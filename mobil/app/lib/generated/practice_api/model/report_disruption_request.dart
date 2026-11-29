//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//
// @dart=2.18

// ignore_for_file: unused_element, unused_import
// ignore_for_file: always_put_required_named_parameters_first
// ignore_for_file: constant_identifier_names
// ignore_for_file: lines_longer_than_80_chars

part of openapi.api;

class ReportDisruptionRequest {
  /// Returns a new [ReportDisruptionRequest] instance.
  ReportDisruptionRequest({
    required this.kind,
    this.note,
    this.clientId,
  });

  DisruptionKind kind;

  ///
  /// Please note: This property should have been non-nullable! Since the specification file
  /// does not include a default value (using the "default:" property), however, the generated
  /// source code must fall back to having a nullable type.
  /// Consider adding a "default:" property in the specification file to hide this note.
  ///
  String? note;

  /// Device-generated id; reporting the same clientId again returns the stored disruption (offline retry, S5)
  ///
  /// Please note: This property should have been non-nullable! Since the specification file
  /// does not include a default value (using the "default:" property), however, the generated
  /// source code must fall back to having a nullable type.
  /// Consider adding a "default:" property in the specification file to hide this note.
  ///
  String? clientId;

  @override
  bool operator ==(Object other) => identical(this, other) || other is ReportDisruptionRequest &&
    other.kind == kind &&
    other.note == note &&
    other.clientId == clientId;

  @override
  int get hashCode =>
    // ignore: unnecessary_parenthesis
    (kind.hashCode) +
    (note == null ? 0 : note!.hashCode) +
    (clientId == null ? 0 : clientId!.hashCode);

  @override
  String toString() => 'ReportDisruptionRequest[kind=$kind, note=$note, clientId=$clientId]';

  Map<String, dynamic> toJson() {
    final json = <String, dynamic>{};
      json[r'kind'] = this.kind;
    if (this.note != null) {
      json[r'note'] = this.note;
    } else {
      json[r'note'] = null;
    }
    if (this.clientId != null) {
      json[r'clientId'] = this.clientId;
    } else {
      json[r'clientId'] = null;
    }
    return json;
  }

  /// Returns a new [ReportDisruptionRequest] instance and imports its values from
  /// [value] if it's a [Map], null otherwise.
  // ignore: prefer_constructors_over_static_methods
  static ReportDisruptionRequest? fromJson(dynamic value) {
    if (value is Map) {
      final json = value.cast<String, dynamic>();

      // Ensure that the map contains the required keys.
      // Note 1: the values aren't checked for validity beyond being non-null.
      // Note 2: this code is stripped in release mode!
      assert(() {
        assert(json.containsKey(r'kind'), 'Required key "ReportDisruptionRequest[kind]" is missing from JSON.');
        assert(json[r'kind'] != null, 'Required key "ReportDisruptionRequest[kind]" has a null value in JSON.');
        return true;
      }());

      return ReportDisruptionRequest(
        kind: DisruptionKind.fromJson(json[r'kind'])!,
        note: mapValueOfType<String>(json, r'note'),
        clientId: mapValueOfType<String>(json, r'clientId'),
      );
    }
    return null;
  }

  static List<ReportDisruptionRequest> listFromJson(dynamic json, {bool growable = false,}) {
    final result = <ReportDisruptionRequest>[];
    if (json is List && json.isNotEmpty) {
      for (final row in json) {
        final value = ReportDisruptionRequest.fromJson(row);
        if (value != null) {
          result.add(value);
        }
      }
    }
    return result.toList(growable: growable);
  }

  static Map<String, ReportDisruptionRequest> mapFromJson(dynamic json) {
    final map = <String, ReportDisruptionRequest>{};
    if (json is Map && json.isNotEmpty) {
      json = json.cast<String, dynamic>(); // ignore: parameter_assignments
      for (final entry in json.entries) {
        final value = ReportDisruptionRequest.fromJson(entry.value);
        if (value != null) {
          map[entry.key] = value;
        }
      }
    }
    return map;
  }

  // maps a json object with a list of ReportDisruptionRequest-objects as value to a dart map
  static Map<String, List<ReportDisruptionRequest>> mapListFromJson(dynamic json, {bool growable = false,}) {
    final map = <String, List<ReportDisruptionRequest>>{};
    if (json is Map && json.isNotEmpty) {
      // ignore: parameter_assignments
      json = json.cast<String, dynamic>();
      for (final entry in json.entries) {
        map[entry.key] = ReportDisruptionRequest.listFromJson(entry.value, growable: growable,);
      }
    }
    return map;
  }

  /// The list of required keys that must be present in a JSON.
  static const requiredKeys = <String>{
    'kind',
  };
}

