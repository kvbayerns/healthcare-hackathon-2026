import 'package:flutter/widgets.dart';

import '../disruptions/disruption.dart';

/// Sprachen der App. Inhalte der KVB (Titel, Texte, Antwortoptionen) kommen
/// vom Server und werden nicht übersetzt.
enum AppLanguage {
  de('DE'),
  en('EN');

  const AppLanguage(this.code);
  final String code;
}

/// Aktuelle Sprache, umschaltbar in der App (DE/EN).
class LanguageController extends ChangeNotifier {
  LanguageController([this._language = AppLanguage.de]);

  AppLanguage _language;
  AppLanguage get language => _language;

  set language(AppLanguage value) {
    if (value == _language) return;
    _language = value;
    notifyListeners();
  }

  void toggle() => language =
      _language == AppLanguage.de ? AppLanguage.en : AppLanguage.de;
}

/// Stellt Sprache und Texte im Widget-Baum bereit: `S.of(context).xyz`.
class LanguageScope extends InheritedNotifier<LanguageController> {
  const LanguageScope({
    super.key,
    required LanguageController controller,
    required super.child,
  }) : super(notifier: controller);

  static LanguageController controllerOf(BuildContext context) => context
      .dependOnInheritedWidgetOfExactType<LanguageScope>()!
      .notifier!;
}

/// Alle UI-Texte in Deutsch und Englisch.
class S {
  const S(this.language);

  final AppLanguage language;

  /// Ohne LanguageScope (z. B. in Einzeltests): Deutsch.
  static S of(BuildContext context) {
    final scope = context.dependOnInheritedWidgetOfExactType<LanguageScope>();
    return S(scope?.notifier?.language ?? AppLanguage.de);
  }

  bool get _en => language == AppLanguage.en;
  String _t(String de, String en) => _en ? en : de;

  // Allgemein
  String get appTitle => _t('Statusmeldung', 'Status report');
  String get switchLanguage => _t('Sprache: Englisch', 'Language: German');
  String get loading => _t('Wird geladen …', 'Loading …');
  String get logout => _t('Abmelden', 'Sign out');

  // Login
  String get loginPrompt => _t('Bitte melden Sie sich an.', 'Please sign in.');
  String get username => _t('Benutzername', 'Username');
  String get password => _t('Passwort', 'Password');
  String get showPassword => _t('Passwort anzeigen', 'Show password');
  String get hidePassword => _t('Passwort verbergen', 'Hide password');
  String get enterUsername =>
      _t('Bitte Benutzername eingeben.', 'Please enter your username.');
  String get enterPassword =>
      _t('Bitte Passwort eingeben.', 'Please enter your password.');
  String get signIn => _t('Anmelden', 'Sign in');
  String get server => _t('Server-Adresse', 'Server address');
  String get serverHint => _t('z. B. 10.39.0.135:8080 – leer = Demo',
      'e.g. 10.39.0.135:8080 – empty = demo');
  String get invalidServer =>
      _t('Ungültige Server-Adresse.', 'Invalid server address.');
  String get secureServerHint => _t(
      'z. B. https://server.example/ – leer = Demo',
      'e.g. https://server.example/ – empty = demo');
  String get invalidSecureServer => _t(
      'Ungültige Server-Adresse. Eine HTTPS-Adresse ist erforderlich.',
      'Invalid server address. An HTTPS address is required.');
  String get demoAccess =>
      _t('Demo-Zugang: praxis / praxis', 'Demo login: praxis / praxis');

  /// Mit Server-Adresse gilt der echte Login (Zugangsdaten von der KVB).
  String get kvbAccess => _t('Zugangsdaten erhalten Sie von der KVB.',
      'Your login is provided by the KVB.');

  // Startseite
  String get tabCurrent => _t('Aktuell', 'Current');
  String get tabArchive => _t('Archiv', 'Archive');
  String get surveys => _t('Umfragen der KVB', 'KVB surveys');
  String get messages => _t('Meldungen der KVB', 'KVB messages');
  String get disruptions => _t('Störungen', 'Disruptions');
  String get noSurveys => _t('Keine Umfragen.', 'No surveys.');
  String get noMessages => _t('Keine Meldungen.', 'No messages.');
  String get noOpenDisruptions =>
      _t('Keine offenen Störungen.', 'No open disruptions.');
  String more(int n) => _t('+ $n weitere', '+ $n more');

  // Nachrichten
  String get survey => _t('Abfrage', 'Survey');
  String get information => _t('Information', 'Information');
  String yourAnswer(String answer) =>
      _t('Ihre Antwort: $answer', 'Your answer: $answer');
  String answerSent(String option) => _t(
        'Antwort „$option“ an die KVB gesendet.',
        'Answer “$option” sent to the KVB.',
      );

  // Störungen
  String get reportDisruption => _t('Störung melden', 'Report disruption');
  String get whatIsTheProblem => _t('Was ist das Problem?', 'What is the problem?');
  String get noteForKvb =>
      _t('Hinweis für die KVB (optional)', 'Note for the KVB (optional)');
  String get noPatientData =>
      _t('Keine Patientendaten eingeben', 'Do not enter patient data');
  String get sendToKvb => _t('An die KVB senden', 'Send to the KVB');
  String get sending => _t('Wird gesendet …', 'Sending …');
  String get resolved => _t('Behoben', 'Resolved');
  String resolveQuestion(String kind) => _t('„$kind“ behoben?', '“$kind” resolved?');
  String get resolveExplanation => _t(
        'Die KVB sieht danach, dass diese Störung nicht mehr besteht.',
        'The KVB will see that this disruption no longer exists.',
      );
  String get cancel => _t('Abbrechen', 'Cancel');
  String get yesResolved => _t('Ja, behoben', 'Yes, resolved');
  String reported(String kind) => _t(
        'Störung „$kind“ an die KVB gemeldet.',
        'Disruption “$kind” reported to the KVB.',
      );
  String markedResolved(String kind) => _t(
        '„$kind“ als behoben gemeldet.',
        '“$kind” reported as resolved.',
      );
  String reportedAt(String time) => _t('gemeldet $time', 'reported $time');
  String get sendFailed => _t(
        'Meldung konnte nicht gesendet werden.',
        'Report could not be sent.',
      );

  /// Gleiche Texte wie im KVB-Dashboard (DE/EN).
  String kind(DisruptionKind kind) => switch (kind) {
        DisruptionKind.flood => _t('Hochwasser', 'Flood'),
        DisruptionKind.power => _t('Stromausfall', 'Power outage'),
        DisruptionKind.storm => _t('Unwetter', 'Severe storm'),
        DisruptionKind.fire => _t('Waldbrand', 'Wildfire'),
        DisruptionKind.epidemic => _t('Epidemie', 'Epidemic'),
        DisruptionKind.comms =>
          _t('Telefon-/Internetausfall', 'Phone / internet outage'),
        DisruptionKind.chemical => _t('Chemieunfall', 'Chemical accident'),
        DisruptionKind.defence => _t('Zivilschutz / Krieg', 'Civil defence / war'),
        DisruptionKind.other => _t('Sonstiges', 'Other'),
      };

  // Archiv
  String get filterAll => _t('Alle', 'All');
  String get archiveEmpty =>
      _t('Noch keine Einträge im Archiv.', 'No entries in the archive yet.');
  String get kvbMessage => _t('Meldung der KVB', 'KVB message');
  String get surveyAnswered => _t('Umfrage beantwortet', 'Survey answered');
  String get disruptionResolved => _t('Störung behoben', 'Disruption resolved');
  String reportedAndResolved(String reported, String resolved) => _t(
        'gemeldet $reported, behoben $resolved',
        'reported $reported, resolved $resolved',
      );

  /// Bekannte Fehlermeldungen aus den Diensten (dort auf Deutsch) übersetzen.
  String error(String message) {
    if (!_en) return message;
    const map = {
      'Ungültige Server-Adresse. Eine HTTPS-Adresse ist erforderlich.':
          'Invalid server address. An HTTPS address is required.',
      'Benutzername oder Passwort ist falsch.':
          'Username or password is incorrect.',
      'Server nicht erreichbar – Meldung nicht gesendet.':
          'Server not reachable – report not sent.',
      'Server nicht erreichbar.': 'Server not reachable.',
      'Zeitüberschreitung – Server nicht erreichbar.':
          'Timeout – server not reachable.',
      'Sitzung abgelaufen oder Zugang gesperrt.':
          'Session expired or access blocked.',
      'Nachrichten konnten nicht geladen werden.':
          'Messages could not be loaded.',
      'Antwort konnte nicht gesendet werden.': 'Answer could not be sent.',
      'Unerwartete Antwort des Servers.': 'Unexpected server response.',
      'Keine Berechtigung.': 'No permission.',
    };
    if (map[message] case final english?) return english;
    if (message.startsWith('Ihr Zugang')) {
      return 'Your access is no longer valid or was blocked by the KVB. '
          'Please contact the KVB.';
    }
    if (message.startsWith('Serverfehler')) {
      return message
          .replaceFirst('Serverfehler', 'Server error')
          .replaceFirst('bitte erneut versuchen', 'please try again');
    }
    return message;
  }
}
