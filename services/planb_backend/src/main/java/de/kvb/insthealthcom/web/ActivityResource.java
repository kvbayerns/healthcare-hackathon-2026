package de.kvb.insthealthcom.web;

import de.kvb.insthealthcom.model.DeviceToken;
import de.kvb.insthealthcom.model.DisruptionEntity;
import de.kvb.insthealthcom.model.KvbMessage;
import de.kvb.insthealthcom.model.KvbNote;
import de.kvb.insthealthcom.model.MessageAnswer;
import de.kvb.insthealthcom.model.OfflinePeriod;
import de.kvb.insthealthcom.model.PracticeAccount;
import de.kvb.insthealthcom.model.PracticeStatus;
import de.kvb.insthealthcom.repository.Queries;

import org.springframework.web.bind.annotation.RestController;
import org.springframework.beans.factory.annotation.Autowired;
import jakarta.persistence.EntityManager;
import jakarta.transaction.Transactional;

import de.kvb.insthealthcom.api.ActivityApi;
import de.kvb.insthealthcom.api.model.PracticeActivity;
import de.kvb.insthealthcom.api.model.TimelineEvent;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.server.ResponseStatusException;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

/**
 * Reachability and history per practice login (operator OpenAPI contract, tag activity). Everything is derived from
 * rows that already exist (tokens, statuses, disruptions, messages, answers, notes) plus {@link OfflinePeriod}.
 * shortcut: computed per request over all rows; fine for hundreds of logins, add aggregates when it grows.
 */
@RestController
@Transactional
public class ActivityResource implements ActivityApi {
    @Autowired EntityManager entityManager;
    @Autowired Queries queries;
    @Autowired Clock clock;


    private static final int TIMELINE_MAX = 300;

    @Override
    public ResponseEntity<List<PracticeActivity>> listPracticeActivity() {
        Instant now = clock.instant();
        List<KvbMessage> surveys = queries.select(KvbMessage.class, "from KvbMessage").stream().filter(m -> !m.options.isEmpty()).toList();
        Map<Long, List<MessageAnswer>> answers = queries.select(MessageAnswer.class, "from MessageAnswer").stream().collect(Collectors.groupingBy(a -> a.messageId));
        List<PracticeActivity> out = new ArrayList<>();
        for (PracticeAccount a : queries.select(PracticeAccount.class, "from PracticeAccount order by practiceName")) {
            boolean online = Presence.online(a, now);
            int answered = 0, unanswered = 0;
            Long oldest = null;
            long responseSum = 0;
            for (KvbMessage m : surveys) {
                if (!reaches(m, a)) {
                    continue;
                }
                MessageAnswer ans = answers.getOrDefault(m.id, List.of()).stream().filter(x -> x.practiceName.equals(a.practiceName)).findFirst().orElse(null);
                if (ans != null) {
                    answered++;
                    responseSum += Math.max(0, seconds(m.sentAt, ans.answeredAt));
                } else {
                    unanswered++;
                    long waiting = seconds(m.sentAt, now);
                    oldest = oldest == null ? waiting : Math.max(oldest, waiting);
                }
            }
            PracticeStatus last = queries.first(PracticeStatus.class, "from PracticeStatus where practiceName = ?1 order by updatedAt desc", a.practiceName);
            out.add(new PracticeActivity().username(a.username).practiceName(a.practiceName).online(online).lastSeenAt(a.lastSeenAt)
                    .offlineSinceSeconds(!online && a.lastSeenAt != null ? seconds(a.lastSeenAt, now) : null)
                    .blocked(a.blocked)
                    .devices((int) queries.count("select count(e) from DeviceToken e where accountId = ?1 and revokedAt is null", a.id))
                    .openDisruptions((int) queries.count("select count(e) from DisruptionEntity e where practiceName = ?1 and resolvedAt is null", a.practiceName))
                    .surveys(answered + unanswered).answered(answered).unanswered(unanswered).oldestUnansweredSeconds(oldest)
                    .avgResponseSeconds(answered == 0 ? null : responseSum / answered)
                    .offlineSeconds24h(offlineLast24h(a, now))
                    .lastStatus(last == null ? null : last.status).lastStatusAt(last == null ? null : last.updatedAt));
        }
        return ResponseEntity.ok(out);
    }

    @Override
    public ResponseEntity<List<TimelineEvent>> getPracticeTimeline(String username) {
        PracticeAccount a = username == null ? null : queries.first(PracticeAccount.class, "from PracticeAccount where username = ?1", username.strip().toLowerCase());
        if (a == null) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND);
        }
        Instant now = clock.instant();
        String name = a.practiceName;
        List<TimelineEvent> ev = new ArrayList<>();
        ev.add(event(a.createdAt, "account", "Login issued by the KVB", null, null));
        for (DeviceToken t : queries.select(DeviceToken.class, "from DeviceToken where accountId = ?1", a.id)) {
            ev.add(event(t.createdAt, "login", "Signed in", t.deviceName, null));
            if (t.revokedAt != null) {
                ev.add(event(t.revokedAt, "logout", a.blocked ? "Signed out / blocked" : "Signed out", t.deviceName, null));
            }
        }
        for (OfflinePeriod p : queries.select(OfflinePeriod.class, "from OfflinePeriod where accountId = ?1", a.id)) {
            ev.add(event(p.fromAt, "offline", "App offline", null, seconds(p.fromAt, p.toAt)));
        }
        if (a.lastSeenAt != null && !Presence.online(a, now)) {
            ev.add(event(a.lastSeenAt, "offline", "App offline (still)", null, seconds(a.lastSeenAt, now)).ongoing(true));
        }
        for (PracticeStatus s : queries.select(PracticeStatus.class, "from PracticeStatus where practiceName = ?1", name)) {
            ev.add(event(s.updatedAt, "status", "Status: " + s.status, s.message, null));
        }
        for (DisruptionEntity d : queries.select(DisruptionEntity.class, "from DisruptionEntity where practiceName = ?1", name)) {
            ev.add(event(d.reportedAt, "disruption", "Disruption reported: " + DisruptionsResource.LABELS.getOrDefault(d.kind, d.kind), d.note, null).ongoing(d.resolvedAt == null));
            if (d.resolvedAt != null) {
                ev.add(event(d.resolvedAt, "disruption_resolved", "Disruption resolved: " + DisruptionsResource.LABELS.getOrDefault(d.kind, d.kind) + ("kvb".equals(d.resolvedBy) ? " (by the KVB)" : ""),
                        null, seconds(d.reportedAt, d.resolvedAt)));
            }
        }
        for (KvbMessage m : queries.select(KvbMessage.class, "select distinct m from KvbMessage m left join m.recipients r where m.audienceAll = true or r = ?1", name)) {
            if (m.sentAt.isBefore(a.createdAt)) {
                continue; // sent before this practice had a login
            }
            ev.add(event(m.sentAt, "message", (m.options.isEmpty() ? "KVB message: " : "KVB survey: ") + m.title, m.body, null));
            if (m.options.isEmpty()) {
                continue;
            }
            MessageAnswer ans = queries.first(MessageAnswer.class, "from MessageAnswer where messageId = ?1 and practiceName = ?2", m.id, name);
            if (ans != null) {
                ev.add(event(ans.answeredAt, "answer", "Replied \"" + ans.answer + "\" to: " + m.title, null, Math.max(0, seconds(m.sentAt, ans.answeredAt))));
            } else {
                ev.add(event(now, "no_answer", "No reply yet to: " + m.title, null, seconds(m.sentAt, now)).ongoing(true));
            }
        }
        for (KvbNote n : queries.select(KvbNote.class, "from KvbNote where practiceName = ?1", name)) {
            ev.add(event(n.sentAt, "note", "Message to the KVB", n.text, null));
        }
        ev.sort(Comparator.comparing(TimelineEvent::getAt).reversed());
        return ResponseEntity.ok(ev.size() > TIMELINE_MAX ? ev.subList(0, TIMELINE_MAX) : ev);
    }

    /** Surveys addressed to this practice after its login existed (same rule as the practice inbox). */
    private static boolean reaches(KvbMessage m, PracticeAccount a) {
        return !m.sentAt.isBefore(a.createdAt) && (m.audienceAll || m.recipients.contains(a.practiceName));
    }

    long offlineLast24h(PracticeAccount a, Instant now) {
        Instant from = now.minus(Duration.ofHours(24));
        long sum = 0;
        for (OfflinePeriod p : queries.select(OfflinePeriod.class, "from OfflinePeriod where accountId = ?1 and toAt > ?2", a.id, from)) {
            sum += seconds(p.fromAt.isBefore(from) ? from : p.fromAt, p.toAt);
        }
        if (a.lastSeenAt != null && !Presence.online(a, now)) {
            sum += seconds(a.lastSeenAt.isBefore(from) ? from : a.lastSeenAt, now);
        }
        return sum;
    }

    private static long seconds(Instant from, Instant to) {
        return Duration.between(from, to).toSeconds();
    }

    private static TimelineEvent event(Instant at, String type, String text, String detail, Long duration) {
        return new TimelineEvent().at(at).type(type).text(text).detail(detail).durationSeconds(duration).ongoing(false);
    }
}
