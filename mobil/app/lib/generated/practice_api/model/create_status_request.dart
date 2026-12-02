//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//
// @dart=2.18

// ignore_for_file: unused_element, unused_import
// ignore_for_file: always_put_required_named_parameters_first
// ignore_for_file: constant_identifier_names
// ignore_for_file: lines_longer_than_80_chars

part of openapi.api;

class CreateStatusRequest {
  /// Returns a new [CreateStatusRequest] instance.
  CreateStatusRequest({
    required this.practiceName,
    required this.status,
    this.message,
  });

  /// Legacy required field; ignored for identity in favor of the Bearer token.
  String practiceName;

  Status status;

  String? message;

  @override
  bool operator ==(Object other) => identical(this, other) || other is CreateStatusRequest &&
    other.practiceName == practiceName &&
    other.status == status &&
    other.message == message;

  @override
  int get hashCode =>
    // ignore: unnecessary_parenthesis
    (practiceName.hashCode) +
    (status.hashCode) +
    (message == null ? 0 : message!.hashCode);

  @override
  String toString() => 'CreateStatusRequest[practiceName=$practiceName, status=$status, message=$message]';

  Map<String, dynamic> toJson() {
    final json = <String, dynamic>{};
      json[r'practiceName'] = this.practiceName;
      json[r'status'] = this.status;
    if (this.message != null) {
      json[r'message'] = this.message;
    } else {
      json[r'message'] = null;
    }
    return json;
  }

  /// Returns a new [CreateStatusRequest] instance and imports its values from
  /// [value] if it's a [Map], null otherwise.
  // ignore: prefer_constructors_over_static_methods
  static CreateStatusRequest? fromJson(dynamic value) {
    if (value is Map) {
      final json = value.cast<String, dynamic>();

      // Ensure that the map contains the required keys.
      // Note 1: the values aren't checked for validity beyond being non-null.
      // Note 2: this code is stripped in release mode!
      assert(() {
        assert(json.containsKey(r'practiceName'), 'Required key "CreateStatusRequest[practiceName]" is missing from JSON.');
        assert(json[r'practiceName'] != null, 'Required key "CreateStatusRequest[practiceName]" has a null value in JSON.');
        assert(json.containsKey(r'status'), 'Required key "CreateStatusRequest[status]" is missing from JSON.');
        assert(json[r'status'] != null, 'Required key "CreateStatusRequest[status]" has a null value in JSON.');
        return true;
      }());

      return CreateStatusRequest(
        practiceName: mapValueOfType<String>(json, r'practiceName')!,
        status: Status.fromJson(json[r'status'])!,
        message: mapValueOfType<String>(json, r'message'),
      );
    }
    return null;
  }

  static List<CreateStatusRequest> listFromJson(dynamic json, {bool growable = false,}) {
    final result = <CreateStatusRequest>[];
    if (json is List && json.isNotEmpty) {
      for (final row in json) {
        final value = CreateStatusRequest.fromJson(row);
        if (value != null) {
          result.add(value);
        }
      }
    }
    return result.toList(growable: growable);
  }

  static Map<String, CreateStatusRequest> mapFromJson(dynamic json) {
    final map = <String, CreateStatusRequest>{};
    if (json is Map && json.isNotEmpty) {
      json = json.cast<String, dynamic>(); // ignore: parameter_assignments
      for (final entry in json.entries) {
        final value = CreateStatusRequest.fromJson(entry.value);
        if (value != null) {
          map[entry.key] = value;
        }
      }
    }
    return map;
  }

  // maps a json object with a list of CreateStatusRequest-objects as value to a dart map
  static Map<String, List<CreateStatusRequest>> mapListFromJson(dynamic json, {bool growable = false,}) {
    final map = <String, List<CreateStatusRequest>>{};
    if (json is Map && json.isNotEmpty) {
      // ignore: parameter_assignments
      json = json.cast<String, dynamic>();
      for (final entry in json.entries) {
        map[entry.key] = CreateStatusRequest.listFromJson(entry.value, growable: growable,);
      }
    }
    return map;
  }

  /// The list of required keys that must be present in a JSON.
  static const requiredKeys = <String>{
    'practiceName',
    'status',
  };
}

