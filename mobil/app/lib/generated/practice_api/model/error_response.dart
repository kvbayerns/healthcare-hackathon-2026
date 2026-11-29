//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//
// @dart=2.18

// ignore_for_file: unused_element, unused_import
// ignore_for_file: always_put_required_named_parameters_first
// ignore_for_file: constant_identifier_names
// ignore_for_file: lines_longer_than_80_chars

part of openapi.api;

class ErrorResponse {
  /// Returns a new [ErrorResponse] instance.
  ErrorResponse({
    required this.timestamp,
    required this.status,
    required this.error,
    required this.path,
  });

  DateTime timestamp;

  int status;

  String error;

  String path;

  @override
  bool operator ==(Object other) => identical(this, other) || other is ErrorResponse &&
    other.timestamp == timestamp &&
    other.status == status &&
    other.error == error &&
    other.path == path;

  @override
  int get hashCode =>
    // ignore: unnecessary_parenthesis
    (timestamp.hashCode) +
    (status.hashCode) +
    (error.hashCode) +
    (path.hashCode);

  @override
  String toString() => 'ErrorResponse[timestamp=$timestamp, status=$status, error=$error, path=$path]';

  Map<String, dynamic> toJson() {
    final json = <String, dynamic>{};
      json[r'timestamp'] = this.timestamp.toUtc().toIso8601String();
      json[r'status'] = this.status;
      json[r'error'] = this.error;
      json[r'path'] = this.path;
    return json;
  }

  /// Returns a new [ErrorResponse] instance and imports its values from
  /// [value] if it's a [Map], null otherwise.
  // ignore: prefer_constructors_over_static_methods
  static ErrorResponse? fromJson(dynamic value) {
    if (value is Map) {
      final json = value.cast<String, dynamic>();

      // Ensure that the map contains the required keys.
      // Note 1: the values aren't checked for validity beyond being non-null.
      // Note 2: this code is stripped in release mode!
      assert(() {
        assert(json.containsKey(r'timestamp'), 'Required key "ErrorResponse[timestamp]" is missing from JSON.');
        assert(json[r'timestamp'] != null, 'Required key "ErrorResponse[timestamp]" has a null value in JSON.');
        assert(json.containsKey(r'status'), 'Required key "ErrorResponse[status]" is missing from JSON.');
        assert(json[r'status'] != null, 'Required key "ErrorResponse[status]" has a null value in JSON.');
        assert(json.containsKey(r'error'), 'Required key "ErrorResponse[error]" is missing from JSON.');
        assert(json[r'error'] != null, 'Required key "ErrorResponse[error]" has a null value in JSON.');
        assert(json.containsKey(r'path'), 'Required key "ErrorResponse[path]" is missing from JSON.');
        assert(json[r'path'] != null, 'Required key "ErrorResponse[path]" has a null value in JSON.');
        return true;
      }());

      return ErrorResponse(
        timestamp: mapDateTime(json, r'timestamp', r'')!,
        status: mapValueOfType<int>(json, r'status')!,
        error: mapValueOfType<String>(json, r'error')!,
        path: mapValueOfType<String>(json, r'path')!,
      );
    }
    return null;
  }

  static List<ErrorResponse> listFromJson(dynamic json, {bool growable = false,}) {
    final result = <ErrorResponse>[];
    if (json is List && json.isNotEmpty) {
      for (final row in json) {
        final value = ErrorResponse.fromJson(row);
        if (value != null) {
          result.add(value);
        }
      }
    }
    return result.toList(growable: growable);
  }

  static Map<String, ErrorResponse> mapFromJson(dynamic json) {
    final map = <String, ErrorResponse>{};
    if (json is Map && json.isNotEmpty) {
      json = json.cast<String, dynamic>(); // ignore: parameter_assignments
      for (final entry in json.entries) {
        final value = ErrorResponse.fromJson(entry.value);
        if (value != null) {
          map[entry.key] = value;
        }
      }
    }
    return map;
  }

  // maps a json object with a list of ErrorResponse-objects as value to a dart map
  static Map<String, List<ErrorResponse>> mapListFromJson(dynamic json, {bool growable = false,}) {
    final map = <String, List<ErrorResponse>>{};
    if (json is Map && json.isNotEmpty) {
      // ignore: parameter_assignments
      json = json.cast<String, dynamic>();
      for (final entry in json.entries) {
        map[entry.key] = ErrorResponse.listFromJson(entry.value, growable: growable,);
      }
    }
    return map;
  }

  /// The list of required keys that must be present in a JSON.
  static const requiredKeys = <String>{
    'timestamp',
    'status',
    'error',
    'path',
  };
}

