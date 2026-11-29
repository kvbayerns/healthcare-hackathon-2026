//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//
// @dart=2.18

// ignore_for_file: unused_element, unused_import
// ignore_for_file: always_put_required_named_parameters_first
// ignore_for_file: constant_identifier_names
// ignore_for_file: lines_longer_than_80_chars

part of openapi.api;

/// Same keys as the dashboard incident types and the app
enum DisruptionKind {
  flood._(r'flood'),
  power._(r'power'),
  storm._(r'storm'),
  fire._(r'fire'),
  epidemic._(r'epidemic'),
  comms._(r'comms'),
  chemical._(r'chemical'),
  defence._(r'defence'),
  other._(r'other'),
  unknownDefaultOpenApi._(r'unknown_default_open_api'),
  ;

  /// Instantiate a new enum with the provided value.
  const DisruptionKind._(this._value);

  /// The underlying value of this enum member.
  final String _value;

  @override
  String toString() => _value;

  /// Encodes this enum as a value suitable for JSON.
  String toJson() => _value;

  /// Returns the instance of [DisruptionKind] that was successfully decoded
  /// from the passed [value] on success, null otherwise.
  static DisruptionKind? fromJson(dynamic value) => DisruptionKindTypeTransformer().decode(value);

  /// Returns a [List] containing instances of [DisruptionKind]
  /// that were successfully decoded from the passed [JSON][json].
  static List<DisruptionKind> listFromJson(dynamic json, {bool growable = false,}) {
    final result = <DisruptionKind>[];
    if (json is List && json.isNotEmpty) {
      for (final row in json) {
        final value = DisruptionKind.fromJson(row);
        if (value != null) {
          result.add(value);
        }
      }
    }
    return result.toList(growable: growable);
  }
}

/// Transformation class that can [encode] an instance of [DisruptionKind] to String,
/// and [decode] dynamic data back to [DisruptionKind].
class DisruptionKindTypeTransformer {
  factory DisruptionKindTypeTransformer() => _instance ??= const DisruptionKindTypeTransformer._();

  const DisruptionKindTypeTransformer._();

  /// Encodes this enum as a value suitable for JSON.
  String encode(DisruptionKind data) => data._value;

  /// Returns the instance of [DisruptionKind] that was successfully decoded
  /// from the passed [data] value on success, null otherwise.
  ///
  /// If [allowNull] is true and the [dynamic value][data] cannot be decoded successfully,
  /// then null is returned. However, if [allowNull] is false and the [dynamic value][data]
  /// cannot be decoded successfully, then an [UnimplementedError] is thrown.
  ///
  /// The [allowNull] is very handy when an API changes and a new enum value is added or removed,
  /// and users are still using an old app with the old code.
  DisruptionKind? decode(dynamic data, {bool allowNull = true}) {
    if (data is DisruptionKind) {
      return data;
    }
    if (data != null) {
      switch (data) {
        case r'flood': return DisruptionKind.flood;
        case r'power': return DisruptionKind.power;
        case r'storm': return DisruptionKind.storm;
        case r'fire': return DisruptionKind.fire;
        case r'epidemic': return DisruptionKind.epidemic;
        case r'comms': return DisruptionKind.comms;
        case r'chemical': return DisruptionKind.chemical;
        case r'defence': return DisruptionKind.defence;
        case r'other': return DisruptionKind.other;
        case r'unknown_default_open_api': return DisruptionKind.unknownDefaultOpenApi;
        default:
          if (!allowNull) {
            throw ArgumentError('Unknown enum value to decode: $data');
          }
      }
    }
    return null;
  }

  /// The singleton instance of this transformer.
  static DisruptionKindTypeTransformer? _instance;
}

