//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//
// @dart=2.18

// ignore_for_file: unused_element, unused_import
// ignore_for_file: always_put_required_named_parameters_first
// ignore_for_file: constant_identifier_names
// ignore_for_file: lines_longer_than_80_chars

part of openapi.api;

class AuthUser {
  /// Returns a new [AuthUser] instance.
  AuthUser({
    required this.id,
    required this.displayName,
    this.roles = const [],
  });

  /// Username
  String id;

  /// Practice name, used for X-Practice-Name and as message recipient
  String displayName;

  List<String> roles;

  @override
  bool operator ==(Object other) => identical(this, other) || other is AuthUser &&
    other.id == id &&
    other.displayName == displayName &&
    _deepEquality.equals(other.roles, roles);

  @override
  int get hashCode =>
    // ignore: unnecessary_parenthesis
    (id.hashCode) +
    (displayName.hashCode) +
    (roles.hashCode);

  @override
  String toString() => 'AuthUser[id=$id, displayName=$displayName, roles=$roles]';

  Map<String, dynamic> toJson() {
    final json = <String, dynamic>{};
      json[r'id'] = this.id;
      json[r'displayName'] = this.displayName;
      json[r'roles'] = this.roles;
    return json;
  }

  /// Returns a new [AuthUser] instance and imports its values from
  /// [value] if it's a [Map], null otherwise.
  // ignore: prefer_constructors_over_static_methods
  static AuthUser? fromJson(dynamic value) {
    if (value is Map) {
      final json = value.cast<String, dynamic>();

      // Ensure that the map contains the required keys.
      // Note 1: the values aren't checked for validity beyond being non-null.
      // Note 2: this code is stripped in release mode!
      assert(() {
        assert(json.containsKey(r'id'), 'Required key "AuthUser[id]" is missing from JSON.');
        assert(json[r'id'] != null, 'Required key "AuthUser[id]" has a null value in JSON.');
        assert(json.containsKey(r'displayName'), 'Required key "AuthUser[displayName]" is missing from JSON.');
        assert(json[r'displayName'] != null, 'Required key "AuthUser[displayName]" has a null value in JSON.');
        assert(json.containsKey(r'roles'), 'Required key "AuthUser[roles]" is missing from JSON.');
        assert(json[r'roles'] != null, 'Required key "AuthUser[roles]" has a null value in JSON.');
        return true;
      }());

      return AuthUser(
        id: mapValueOfType<String>(json, r'id')!,
        displayName: mapValueOfType<String>(json, r'displayName')!,
        roles: json[r'roles'] is Iterable
            ? (json[r'roles'] as Iterable).cast<String>().toList(growable: false)
            : const [],
      );
    }
    return null;
  }

  static List<AuthUser> listFromJson(dynamic json, {bool growable = false,}) {
    final result = <AuthUser>[];
    if (json is List && json.isNotEmpty) {
      for (final row in json) {
        final value = AuthUser.fromJson(row);
        if (value != null) {
          result.add(value);
        }
      }
    }
    return result.toList(growable: growable);
  }

  static Map<String, AuthUser> mapFromJson(dynamic json) {
    final map = <String, AuthUser>{};
    if (json is Map && json.isNotEmpty) {
      json = json.cast<String, dynamic>(); // ignore: parameter_assignments
      for (final entry in json.entries) {
        final value = AuthUser.fromJson(entry.value);
        if (value != null) {
          map[entry.key] = value;
        }
      }
    }
    return map;
  }

  // maps a json object with a list of AuthUser-objects as value to a dart map
  static Map<String, List<AuthUser>> mapListFromJson(dynamic json, {bool growable = false,}) {
    final map = <String, List<AuthUser>>{};
    if (json is Map && json.isNotEmpty) {
      // ignore: parameter_assignments
      json = json.cast<String, dynamic>();
      for (final entry in json.entries) {
        map[entry.key] = AuthUser.listFromJson(entry.value, growable: growable,);
      }
    }
    return map;
  }

  /// The list of required keys that must be present in a JSON.
  static const requiredKeys = <String>{
    'id',
    'displayName',
    'roles',
  };
}

