//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//
// @dart=2.18

// ignore_for_file: unused_element, unused_import
// ignore_for_file: always_put_required_named_parameters_first
// ignore_for_file: constant_identifier_names
// ignore_for_file: lines_longer_than_80_chars

part of openapi.api;

class Disruption {
  /// Returns a new [Disruption] instance.
  Disruption({
    required this.id,
    required this.practiceName,
    required this.kind,
    this.note,
    required this.reportedAt,
    this.resolvedAt,
    this.resolvedBy,
  });

  String id;

  String practiceName;

  DisruptionKind kind;

  String? note;

  DateTime reportedAt;

  DateTime? resolvedAt;

  /// `practice` or `kvb`
  String? resolvedBy;

  @override
  bool operator ==(Object other) => identical(this, other) || other is Disruption &&
    other.id == id &&
    other.practiceName == practiceName &&
    other.kind == kind &&
    other.note == note &&
    other.reportedAt == reportedAt &&
    other.resolvedAt == resolvedAt &&
    other.resolvedBy == resolvedBy;

  @override
  int get hashCode =>
    // ignore: unnecessary_parenthesis
    (id.hashCode) +
    (practiceName.hashCode) +
    (kind.hashCode) +
    (note == null ? 0 : note!.hashCode) +
    (reportedAt.hashCode) +
    (resolvedAt == null ? 0 : resolvedAt!.hashCode) +
    (resolvedBy == null ? 0 : resolvedBy!.hashCode);

  @override
  String toString() => 'Disruption[id=$id, practiceName=$practiceName, kind=$kind, note=$note, reportedAt=$reportedAt, resolvedAt=$resolvedAt, resolvedBy=$resolvedBy]';

  Map<String, dynamic> toJson() {
    final json = <String, dynamic>{};
      json[r'id'] = this.id;
      json[r'practiceName'] = this.practiceName;
      json[r'kind'] = this.kind;
    if (this.note != null) {
      json[r'note'] = this.note;
    } else {
      json[r'note'] = null;
    }
      json[r'reportedAt'] = this.reportedAt.toUtc().toIso8601String();
    if (this.resolvedAt != null) {
      json[r'resolvedAt'] = this.resolvedAt!.toUtc().toIso8601String();
    } else {
      json[r'resolvedAt'] = null;
    }
    if (this.resolvedBy != null) {
      json[r'resolvedBy'] = this.resolvedBy;
    } else {
      json[r'resolvedBy'] = null;
    }
    return json;
  }

  /// Returns a new [Disruption] instance and imports its values from
  /// [value] if it's a [Map], null otherwise.
  // ignore: prefer_constructors_over_static_methods
  static Disruption? fromJson(dynamic value) {
    if (value is Map) {
      final json = value.cast<String, dynamic>();

      // Ensure that the map contains the required keys.
      // Note 1: the values aren't checked for validity beyond being non-null.
      // Note 2: this code is stripped in release mode!
      assert(() {
        assert(json.containsKey(r'id'), 'Required key "Disruption[id]" is missing from JSON.');
        assert(json[r'id'] != null, 'Required key "Disruption[id]" has a null value in JSON.');
        assert(json.containsKey(r'practiceName'), 'Required key "Disruption[practiceName]" is missing from JSON.');
        assert(json[r'practiceName'] != null, 'Required key "Disruption[practiceName]" has a null value in JSON.');
        assert(json.containsKey(r'kind'), 'Required key "Disruption[kind]" is missing from JSON.');
        assert(json[r'kind'] != null, 'Required key "Disruption[kind]" has a null value in JSON.');
        assert(json.containsKey(r'reportedAt'), 'Required key "Disruption[reportedAt]" is missing from JSON.');
        assert(json[r'reportedAt'] != null, 'Required key "Disruption[reportedAt]" has a null value in JSON.');
        return true;
      }());

      return Disruption(
        id: mapValueOfType<String>(json, r'id')!,
        practiceName: mapValueOfType<String>(json, r'practiceName')!,
        kind: DisruptionKind.fromJson(json[r'kind'])!,
        note: mapValueOfType<String>(json, r'note'),
        reportedAt: mapDateTime(json, r'reportedAt', r'')!,
        resolvedAt: mapDateTime(json, r'resolvedAt', r''),
        resolvedBy: mapValueOfType<String>(json, r'resolvedBy'),
      );
    }
    return null;
  }

  static List<Disruption> listFromJson(dynamic json, {bool growable = false,}) {
    final result = <Disruption>[];
    if (json is List && json.isNotEmpty) {
      for (final row in json) {
        final value = Disruption.fromJson(row);
        if (value != null) {
          result.add(value);
        }
      }
    }
    return result.toList(growable: growable);
  }

  static Map<String, Disruption> mapFromJson(dynamic json) {
    final map = <String, Disruption>{};
    if (json is Map && json.isNotEmpty) {
      json = json.cast<String, dynamic>(); // ignore: parameter_assignments
      for (final entry in json.entries) {
        final value = Disruption.fromJson(entry.value);
        if (value != null) {
          map[entry.key] = value;
        }
      }
    }
    return map;
  }

  // maps a json object with a list of Disruption-objects as value to a dart map
  static Map<String, List<Disruption>> mapListFromJson(dynamic json, {bool growable = false,}) {
    final map = <String, List<Disruption>>{};
    if (json is Map && json.isNotEmpty) {
      // ignore: parameter_assignments
      json = json.cast<String, dynamic>();
      for (final entry in json.entries) {
        map[entry.key] = Disruption.listFromJson(entry.value, growable: growable,);
      }
    }
    return map;
  }

  /// The list of required keys that must be present in a JSON.
  static const requiredKeys = <String>{
    'id',
    'practiceName',
    'kind',
    'reportedAt',
  };
}

