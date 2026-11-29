//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//
// @dart=2.18

// ignore_for_file: unused_element, unused_import
// ignore_for_file: always_put_required_named_parameters_first
// ignore_for_file: constant_identifier_names
// ignore_for_file: lines_longer_than_80_chars

part of openapi.api;

class PracticeNote {
  /// Returns a new [PracticeNote] instance.
  PracticeNote({
    required this.id,
    required this.practiceName,
    required this.text,
    required this.sentAt,
    required this.read,
  });

  String id;

  String practiceName;

  String text;

  DateTime sentAt;

  /// Whether the KVB has read it.
  bool read;

  @override
  bool operator ==(Object other) => identical(this, other) || other is PracticeNote &&
    other.id == id &&
    other.practiceName == practiceName &&
    other.text == text &&
    other.sentAt == sentAt &&
    other.read == read;

  @override
  int get hashCode =>
    // ignore: unnecessary_parenthesis
    (id.hashCode) +
    (practiceName.hashCode) +
    (text.hashCode) +
    (sentAt.hashCode) +
    (read.hashCode);

  @override
  String toString() => 'PracticeNote[id=$id, practiceName=$practiceName, text=$text, sentAt=$sentAt, read=$read]';

  Map<String, dynamic> toJson() {
    final json = <String, dynamic>{};
      json[r'id'] = this.id;
      json[r'practiceName'] = this.practiceName;
      json[r'text'] = this.text;
      json[r'sentAt'] = this.sentAt.toUtc().toIso8601String();
      json[r'read'] = this.read;
    return json;
  }

  /// Returns a new [PracticeNote] instance and imports its values from
  /// [value] if it's a [Map], null otherwise.
  // ignore: prefer_constructors_over_static_methods
  static PracticeNote? fromJson(dynamic value) {
    if (value is Map) {
      final json = value.cast<String, dynamic>();

      // Ensure that the map contains the required keys.
      // Note 1: the values aren't checked for validity beyond being non-null.
      // Note 2: this code is stripped in release mode!
      assert(() {
        assert(json.containsKey(r'id'), 'Required key "PracticeNote[id]" is missing from JSON.');
        assert(json[r'id'] != null, 'Required key "PracticeNote[id]" has a null value in JSON.');
        assert(json.containsKey(r'practiceName'), 'Required key "PracticeNote[practiceName]" is missing from JSON.');
        assert(json[r'practiceName'] != null, 'Required key "PracticeNote[practiceName]" has a null value in JSON.');
        assert(json.containsKey(r'text'), 'Required key "PracticeNote[text]" is missing from JSON.');
        assert(json[r'text'] != null, 'Required key "PracticeNote[text]" has a null value in JSON.');
        assert(json.containsKey(r'sentAt'), 'Required key "PracticeNote[sentAt]" is missing from JSON.');
        assert(json[r'sentAt'] != null, 'Required key "PracticeNote[sentAt]" has a null value in JSON.');
        assert(json.containsKey(r'read'), 'Required key "PracticeNote[read]" is missing from JSON.');
        assert(json[r'read'] != null, 'Required key "PracticeNote[read]" has a null value in JSON.');
        return true;
      }());

      return PracticeNote(
        id: mapValueOfType<String>(json, r'id')!,
        practiceName: mapValueOfType<String>(json, r'practiceName')!,
        text: mapValueOfType<String>(json, r'text')!,
        sentAt: mapDateTime(json, r'sentAt', r'')!,
        read: mapValueOfType<bool>(json, r'read')!,
      );
    }
    return null;
  }

  static List<PracticeNote> listFromJson(dynamic json, {bool growable = false,}) {
    final result = <PracticeNote>[];
    if (json is List && json.isNotEmpty) {
      for (final row in json) {
        final value = PracticeNote.fromJson(row);
        if (value != null) {
          result.add(value);
        }
      }
    }
    return result.toList(growable: growable);
  }

  static Map<String, PracticeNote> mapFromJson(dynamic json) {
    final map = <String, PracticeNote>{};
    if (json is Map && json.isNotEmpty) {
      json = json.cast<String, dynamic>(); // ignore: parameter_assignments
      for (final entry in json.entries) {
        final value = PracticeNote.fromJson(entry.value);
        if (value != null) {
          map[entry.key] = value;
        }
      }
    }
    return map;
  }

  // maps a json object with a list of PracticeNote-objects as value to a dart map
  static Map<String, List<PracticeNote>> mapListFromJson(dynamic json, {bool growable = false,}) {
    final map = <String, List<PracticeNote>>{};
    if (json is Map && json.isNotEmpty) {
      // ignore: parameter_assignments
      json = json.cast<String, dynamic>();
      for (final entry in json.entries) {
        map[entry.key] = PracticeNote.listFromJson(entry.value, growable: growable,);
      }
    }
    return map;
  }

  /// The list of required keys that must be present in a JSON.
  static const requiredKeys = <String>{
    'id',
    'practiceName',
    'text',
    'sentAt',
    'read',
  };
}

