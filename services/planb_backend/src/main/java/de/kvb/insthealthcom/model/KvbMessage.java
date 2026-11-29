package de.kvb.insthealthcom.model;

import jakarta.persistence.Id;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.SequenceGenerator;
import jakarta.persistence.CollectionTable;
import jakarta.persistence.Column;
import jakarta.persistence.ElementCollection;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.Table;

import java.time.Instant;
import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;

/** A message or survey sent by the KVB to all practices or to a fixed recipient list (see contracts/mobile-api.md). */
@Entity
@Table(name = "kvb_message")
public class KvbMessage {
    @Id
    @GeneratedValue(strategy = GenerationType.SEQUENCE, generator = "kvb_message_generator")
    @SequenceGenerator(name = "kvb_message_generator", sequenceName = "kvb_message_seq", allocationSize = 50)
    public Long id;


    public static final String INFO = "INFO";
    public static final String SURVEY = "SURVEY";

    @Column(nullable = false, length = 10)
    public String type;

    @Column(nullable = false, length = 120)
    public String title;

    @Column(length = 2000)
    public String body;

    /** Answer options for SURVEY messages, in display order; empty for INFO. */
    @ElementCollection(fetch = FetchType.EAGER)
    @CollectionTable(name = "kvb_message_option", joinColumns = @JoinColumn(name = "message_id"))
    @Column(name = "option_text", length = 60)
    public List<String> options = new ArrayList<>();

    /** true = every practice; false = only {@link #recipients}. Frozen at send time. */
    @Column(nullable = false)
    public boolean audienceAll;

    @ElementCollection
    @CollectionTable(name = "kvb_message_recipient", joinColumns = @JoinColumn(name = "message_id"))
    @Column(name = "practice_name", length = 200)
    public Set<String> recipients = new LinkedHashSet<>();

    /** Optional record of how the audience was chosen (centre + radius on the dashboard map). */
    public Double targetLat;
    public Double targetLon;
    public Double targetRadiusKm;
    @Column(length = 120)
    public String targetLabel;

    @Column(nullable = false)
    public Instant sentAt = Instant.now();

    public boolean isVisibleTo(String practiceName) {
        return audienceAll || recipients.contains(practiceName);
    }
}
