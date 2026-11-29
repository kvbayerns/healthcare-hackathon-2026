//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//
// @dart=2.18

// ignore_for_file: unused_element, unused_import
// ignore_for_file: always_put_required_named_parameters_first
// ignore_for_file: constant_identifier_names
// ignore_for_file: lines_longer_than_80_chars

part of openapi.api;


class PracticeDisruptionsApi {
  PracticeDisruptionsApi([ApiClient? apiClient]) : apiClient = apiClient ?? defaultApiClient;

  final ApiClient apiClient;

  /// This practice's disruptions, newest first
  ///
  /// Note: This method returns the HTTP [Response].
  ///
  /// Parameters:
  ///
  /// * [String] xPracticeName:
  ///   Ignored; the authenticated Bearer token supplies the practice identity.
  ///
  /// * [String] state:
  ///   `open` (default), `resolved` or `all`
  Future<Response> listOwnDisruptionsWithHttpInfo({ String? xPracticeName, String? state, Future<void>? abortTrigger, }) async {
    // ignore: prefer_const_declarations
    final path = r'/api/practice/disruptions';

    // ignore: prefer_final_locals
    Object? postBody;

    final queryParams = <QueryParam>[];
    final headerParams = <String, String>{};
    final formParams = <String, String>{};

    if (state != null) {
      queryParams.addAll(_queryParams('', 'state', state));
    }

    if (xPracticeName != null) {
      headerParams[r'X-Practice-Name'] = parameterToString(xPracticeName);
    }

    const contentTypes = <String>[];


    return apiClient.invokeAPI(
      path,
      'GET',
      queryParams,
      postBody,
      headerParams,
      formParams,
      contentTypes.isEmpty ? null : contentTypes.first,
      abortTrigger: abortTrigger,
    );
  }

  /// This practice's disruptions, newest first
  ///
  /// Parameters:
  ///
  /// * [String] xPracticeName:
  ///   Ignored; the authenticated Bearer token supplies the practice identity.
  ///
  /// * [String] state:
  ///   `open` (default), `resolved` or `all`
  Future<List<Disruption>?> listOwnDisruptions({ String? xPracticeName, String? state, Future<void>? abortTrigger, }) async {
    final response = await listOwnDisruptionsWithHttpInfo(xPracticeName: xPracticeName, state: state, abortTrigger: abortTrigger,);
    if (response.statusCode >= HttpStatus.badRequest) {
      throw ApiException(response.statusCode, await _decodeBodyBytes(response));
    }
    // When a remote server returns no body with a status of 204, we shall not decode it.
    // At the time of writing this, `dart:convert` will throw an "Unexpected end of input"
    // FormatException when trying to decode an empty string.
    if (response.body.isNotEmpty && response.statusCode != HttpStatus.noContent) {
      final responseBody = await _decodeBodyBytes(response);
      return (await apiClient.deserializeAsync(responseBody, 'List<Disruption>') as List)
        .cast<Disruption>()
        .toList(growable: false);

    }
    return null;
  }

  /// Report a disruption. Also posts a LIMITED status (\"Störung: <Art> – <Notiz>\") so status views stay in sync.
  ///
  /// Note: This method returns the HTTP [Response].
  ///
  /// Parameters:
  ///
  /// * [ReportDisruptionRequest] reportDisruptionRequest (required):
  ///
  /// * [String] xPracticeName:
  ///   Ignored; the authenticated Bearer token supplies the practice identity.
  Future<Response> reportDisruptionWithHttpInfo(ReportDisruptionRequest reportDisruptionRequest, { String? xPracticeName, Future<void>? abortTrigger, }) async {
    // ignore: prefer_const_declarations
    final path = r'/api/practice/disruptions';

    // ignore: prefer_final_locals
    Object? postBody = reportDisruptionRequest;

    final queryParams = <QueryParam>[];
    final headerParams = <String, String>{};
    final formParams = <String, String>{};

    if (xPracticeName != null) {
      headerParams[r'X-Practice-Name'] = parameterToString(xPracticeName);
    }

    const contentTypes = <String>['application/json'];


    return apiClient.invokeAPI(
      path,
      'POST',
      queryParams,
      postBody,
      headerParams,
      formParams,
      contentTypes.isEmpty ? null : contentTypes.first,
      abortTrigger: abortTrigger,
    );
  }

  /// Report a disruption. Also posts a LIMITED status (\"Störung: <Art> – <Notiz>\") so status views stay in sync.
  ///
  /// Parameters:
  ///
  /// * [ReportDisruptionRequest] reportDisruptionRequest (required):
  ///
  /// * [String] xPracticeName:
  ///   Ignored; the authenticated Bearer token supplies the practice identity.
  Future<Disruption?> reportDisruption(ReportDisruptionRequest reportDisruptionRequest, { String? xPracticeName, Future<void>? abortTrigger, }) async {
    final response = await reportDisruptionWithHttpInfo(reportDisruptionRequest, xPracticeName: xPracticeName, abortTrigger: abortTrigger,);
    if (response.statusCode >= HttpStatus.badRequest) {
      throw ApiException(response.statusCode, await _decodeBodyBytes(response));
    }
    // When a remote server returns no body with a status of 204, we shall not decode it.
    // At the time of writing this, `dart:convert` will throw an "Unexpected end of input"
    // FormatException when trying to decode an empty string.
    if (response.body.isNotEmpty && response.statusCode != HttpStatus.noContent) {
      return await apiClient.deserializeAsync(await _decodeBodyBytes(response), 'Disruption',) as Disruption;
    
    }
    return null;
  }

  /// Mark own disruption resolved. Posts \"Störung behoben: …\" (OPERATIONAL if none open, else LIMITED).
  ///
  /// Note: This method returns the HTTP [Response].
  ///
  /// Parameters:
  ///
  /// * [String] id (required):
  ///
  /// * [String] xPracticeName:
  ///   Ignored; the authenticated Bearer token supplies the practice identity.
  Future<Response> resolveOwnDisruptionWithHttpInfo(String id, { String? xPracticeName, Future<void>? abortTrigger, }) async {
    // ignore: prefer_const_declarations
    final path = r'/api/practice/disruptions/{id}/resolve'
      .replaceAll('{id}', id);

    // ignore: prefer_final_locals
    Object? postBody;

    final queryParams = <QueryParam>[];
    final headerParams = <String, String>{};
    final formParams = <String, String>{};

    if (xPracticeName != null) {
      headerParams[r'X-Practice-Name'] = parameterToString(xPracticeName);
    }

    const contentTypes = <String>[];


    return apiClient.invokeAPI(
      path,
      'POST',
      queryParams,
      postBody,
      headerParams,
      formParams,
      contentTypes.isEmpty ? null : contentTypes.first,
      abortTrigger: abortTrigger,
    );
  }

  /// Mark own disruption resolved. Posts \"Störung behoben: …\" (OPERATIONAL if none open, else LIMITED).
  ///
  /// Parameters:
  ///
  /// * [String] id (required):
  ///
  /// * [String] xPracticeName:
  ///   Ignored; the authenticated Bearer token supplies the practice identity.
  Future<Disruption?> resolveOwnDisruption(String id, { String? xPracticeName, Future<void>? abortTrigger, }) async {
    final response = await resolveOwnDisruptionWithHttpInfo(id, xPracticeName: xPracticeName, abortTrigger: abortTrigger,);
    if (response.statusCode >= HttpStatus.badRequest) {
      throw ApiException(response.statusCode, await _decodeBodyBytes(response));
    }
    // When a remote server returns no body with a status of 204, we shall not decode it.
    // At the time of writing this, `dart:convert` will throw an "Unexpected end of input"
    // FormatException when trying to decode an empty string.
    if (response.body.isNotEmpty && response.statusCode != HttpStatus.noContent) {
      return await apiClient.deserializeAsync(await _decodeBodyBytes(response), 'Disruption',) as Disruption;
    
    }
    return null;
  }
}
