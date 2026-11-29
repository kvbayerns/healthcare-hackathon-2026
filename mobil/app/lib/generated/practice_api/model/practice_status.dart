//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//
// @dart=2.18

// ignore_for_file: unused_element, unused_import
// ignore_for_file: always_put_required_named_parameters_first
// ignore_for_file: constant_identifier_names
// ignore_for_file: lines_longer_than_80_chars

part of openapi.api;

class PracticeStatus {
  /// Returns a new [PracticeStatus] instance.
  PracticeStatus({
    required this.id,
    required this.practiceName,
    required this.status,
    required this.message,
    required this.updatedAt,
  });

  int id;

  String practiceName;

  Status status;

  String? message;

  DateTime updatedAt;

  @override
  bool operator ==(Object other) => identical(this, other) || other is PracticeStatus &&
    other.id == id &&
    other.practiceName == practiceName &&
    other.status == status &&
    other.message == message &&
    other.updatedAt == updatedAt;

  @override
  int get hashCode =>
    // ignore: unnecessary_parenthesis
    (id.hashCode) +
    (practiceName.hashCode) +
    (status.hashCode) +
    (message == null ? 0 : message!.hashCode) +
    (updatedAt.hashCode);

  @override
  String toString() => 'PracticeStatus[id=$id, practiceName=$practiceName, status=$status, message=$message, updatedAt=$updatedAt]';

  Map<String, dynamic> toJson() {
    final json = <String, dynamic>{};
      json[r'id'] = this.id;
      json[r'practiceName'] = this.practiceName;
      json[r'status'] = this.status;
    if (this.message != null) {
      json[r'message'] = this.message;
    } else {
      json[r'message'] = null;
    }
      json[r'updatedAt'] = this.updatedAt.toUtc().toIso8601String();
    return json;
  }

  /// Returns a new [PracticeStatus] instance and imports its values from
  /// [value] if it's a [Map], null otherwise.
  // ignore: prefer_constructors_over_static_methods
  static PracticeStatus? fromJson(dynamic value) {
    if (value is Map) {
      final json = value.cast<String, dynamic>();

      // Ensure that the map contains the required keys.
      // Note 1: the values aren't checked for validity beyond being non-null.
      // Note 2: this code is stripped in release mode!
      assert(() {
        assert(json.containsKey(r'id'), 'Required key "PracticeStatus[id]" is missing from JSON.');
        assert(json[r'id'] != null, 'Required key "PracticeStatus[id]" has a null value in JSON.');
        assert(json.containsKey(r'practiceName'), 'Required key "PracticeStatus[practiceName]" is missing from JSON.');
        assert(json[r'practiceName'] != null, 'Required key "PracticeStatus[practiceName]" has a null value in JSON.');
        assert(json.containsKey(r'status'), 'Required key "PracticeStatus[status]" is missing from JSON.');
        assert(json[r'status'] != null, 'Required key "PracticeStatus[status]" has a null value in JSON.');
        assert(json.containsKey(r'message'), 'Required key "PracticeStatus[message]" is missing from JSON.');
        assert(json.containsKey(r'updatedAt'), 'Required key "PracticeStatus[updatedAt]" is missing from JSON.');
        assert(json[r'updatedAt'] != null, 'Required key "PracticeStatus[updatedAt]" has a null value in JSON.');
        return true;
      }());

      return PracticeStatus(
        id: mapValueOfType<int>(json, r'id')!,
        practiceName: mapValueOfType<String>(json, r'practiceName')!,
        status: Status.fromJson(json[r'status'])!,
        message: mapValueOfType<String>(json, r'message'),
        updatedAt: mapDateTime(json, r'updatedAt', r'')!,
      );
    }
    return null;
  }

  static List<PracticeStatus> listFromJson(dynamic json, {bool growable = false,}) {
    final result = <PracticeStatus>[];
    if (json is List && json.isNotEmpty) {
      for (final row in json) {
        final value = PracticeStatus.fromJson(row);
        if (value != null) {
          result.add(value);
        }
      }
    }
    return result.toList(growable: growable);
  }

  static Map<String, PracticeStatus> mapFromJson(dynamic json) {
    final map = <String, PracticeStatus>{};
    if (json is Map && json.isNotEmpty) {
      json = json.cast<String, dynamic>(); // ignore: parameter_assignments
      for (final entry in json.entries) {
        final value = PracticeStatus.fromJson(entry.value);
        if (value != null) {
          map[entry.key] = value;
        }
      }
    }
    return map;
  }

  // maps a json object with a list of PracticeStatus-objects as value to a dart map
  static Map<String, List<PracticeStatus>> mapListFromJson(dynamic json, {bool growable = false,}) {
    final map = <String, List<PracticeStatus>>{};
    if (json is Map && json.isNotEmpty) {
      // ignore: parameter_assignments
      json = json.cast<String, dynamic>();
      for (final entry in json.entries) {
        map[entry.key] = PracticeStatus.listFromJson(entry.value, growable: growable,);
      }
    }
    return map;
  }

  /// The list of required keys that must be present in a JSON.
  static const requiredKeys = <String>{
    'id',
    'practiceName',
    'status',
    'message',
    'updatedAt',
  };
}

