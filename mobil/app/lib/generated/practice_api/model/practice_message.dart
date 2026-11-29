//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//
// @dart=2.18

// ignore_for_file: unused_element, unused_import
// ignore_for_file: always_put_required_named_parameters_first
// ignore_for_file: constant_identifier_names
// ignore_for_file: lines_longer_than_80_chars

part of openapi.api;

class PracticeMessage {
  /// Returns a new [PracticeMessage] instance.
  PracticeMessage({
    required this.id,
    required this.type,
    required this.title,
    required this.body,
    required this.sentAt,
    this.options = const [],
    required this.answer,
  });

  String id;

  MessageType type;

  String title;

  String? body;

  DateTime sentAt;

  /// Empty for INFO.
  List<String> options;

  /// This practice's answer; null while open.
  String? answer;

  @override
  bool operator ==(Object other) => identical(this, other) || other is PracticeMessage &&
    other.id == id &&
    other.type == type &&
    other.title == title &&
    other.body == body &&
    other.sentAt == sentAt &&
    _deepEquality.equals(other.options, options) &&
    other.answer == answer;

  @override
  int get hashCode =>
    // ignore: unnecessary_parenthesis
    (id.hashCode) +
    (type.hashCode) +
    (title.hashCode) +
    (body == null ? 0 : body!.hashCode) +
    (sentAt.hashCode) +
    (options.hashCode) +
    (answer == null ? 0 : answer!.hashCode);

  @override
  String toString() => 'PracticeMessage[id=$id, type=$type, title=$title, body=$body, sentAt=$sentAt, options=$options, answer=$answer]';

  Map<String, dynamic> toJson() {
    final json = <String, dynamic>{};
      json[r'id'] = this.id;
      json[r'type'] = this.type;
      json[r'title'] = this.title;
    if (this.body != null) {
      json[r'body'] = this.body;
    } else {
      json[r'body'] = null;
    }
      json[r'sentAt'] = this.sentAt.toUtc().toIso8601String();
      json[r'options'] = this.options;
    if (this.answer != null) {
      json[r'answer'] = this.answer;
    } else {
      json[r'answer'] = null;
    }
    return json;
  }

  /// Returns a new [PracticeMessage] instance and imports its values from
  /// [value] if it's a [Map], null otherwise.
  // ignore: prefer_constructors_over_static_methods
  static PracticeMessage? fromJson(dynamic value) {
    if (value is Map) {
      final json = value.cast<String, dynamic>();

      // Ensure that the map contains the required keys.
      // Note 1: the values aren't checked for validity beyond being non-null.
      // Note 2: this code is stripped in release mode!
      assert(() {
        assert(json.containsKey(r'id'), 'Required key "PracticeMessage[id]" is missing from JSON.');
        assert(json[r'id'] != null, 'Required key "PracticeMessage[id]" has a null value in JSON.');
        assert(json.containsKey(r'type'), 'Required key "PracticeMessage[type]" is missing from JSON.');
        assert(json[r'type'] != null, 'Required key "PracticeMessage[type]" has a null value in JSON.');
        assert(json.containsKey(r'title'), 'Required key "PracticeMessage[title]" is missing from JSON.');
        assert(json[r'title'] != null, 'Required key "PracticeMessage[title]" has a null value in JSON.');
        assert(json.containsKey(r'body'), 'Required key "PracticeMessage[body]" is missing from JSON.');
        assert(json.containsKey(r'sentAt'), 'Required key "PracticeMessage[sentAt]" is missing from JSON.');
        assert(json[r'sentAt'] != null, 'Required key "PracticeMessage[sentAt]" has a null value in JSON.');
        assert(json.containsKey(r'options'), 'Required key "PracticeMessage[options]" is missing from JSON.');
        assert(json[r'options'] != null, 'Required key "PracticeMessage[options]" has a null value in JSON.');
        assert(json.containsKey(r'answer'), 'Required key "PracticeMessage[answer]" is missing from JSON.');
        return true;
      }());

      return PracticeMessage(
        id: mapValueOfType<String>(json, r'id')!,
        type: MessageType.fromJson(json[r'type'])!,
        title: mapValueOfType<String>(json, r'title')!,
        body: mapValueOfType<String>(json, r'body'),
        sentAt: mapDateTime(json, r'sentAt', r'')!,
        options: json[r'options'] is Iterable
            ? (json[r'options'] as Iterable).cast<String>().toList(growable: false)
            : const [],
        answer: mapValueOfType<String>(json, r'answer'),
      );
    }
    return null;
  }

  static List<PracticeMessage> listFromJson(dynamic json, {bool growable = false,}) {
    final result = <PracticeMessage>[];
    if (json is List && json.isNotEmpty) {
      for (final row in json) {
        final value = PracticeMessage.fromJson(row);
        if (value != null) {
          result.add(value);
        }
      }
    }
    return result.toList(growable: growable);
  }

  static Map<String, PracticeMessage> mapFromJson(dynamic json) {
    final map = <String, PracticeMessage>{};
    if (json is Map && json.isNotEmpty) {
      json = json.cast<String, dynamic>(); // ignore: parameter_assignments
      for (final entry in json.entries) {
        final value = PracticeMessage.fromJson(entry.value);
        if (value != null) {
          map[entry.key] = value;
        }
      }
    }
    return map;
  }

  // maps a json object with a list of PracticeMessage-objects as value to a dart map
  static Map<String, List<PracticeMessage>> mapListFromJson(dynamic json, {bool growable = false,}) {
    final map = <String, List<PracticeMessage>>{};
    if (json is Map && json.isNotEmpty) {
      // ignore: parameter_assignments
      json = json.cast<String, dynamic>();
      for (final entry in json.entries) {
        map[entry.key] = PracticeMessage.listFromJson(entry.value, growable: growable,);
      }
    }
    return map;
  }

  /// The list of required keys that must be present in a JSON.
  static const requiredKeys = <String>{
    'id',
    'type',
    'title',
    'body',
    'sentAt',
    'options',
    'answer',
  };
}

