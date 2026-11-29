//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//
// @dart=2.18

// ignore_for_file: unused_element, unused_import
// ignore_for_file: always_put_required_named_parameters_first
// ignore_for_file: constant_identifier_names
// ignore_for_file: lines_longer_than_80_chars

part of openapi.api;


class PracticeNotesApi {
  PracticeNotesApi([ApiClient? apiClient]) : apiClient = apiClient ?? defaultApiClient;

  final ApiClient apiClient;

  /// Messages this practice sent to the KVB, newest first
  ///
  /// Note: This method returns the HTTP [Response].
  ///
  /// Parameters:
  ///
  /// * [String] xPracticeName:
  ///   Ignored; the authenticated Bearer token supplies the practice identity.
  Future<Response> listOwnPracticeNotesWithHttpInfo({ String? xPracticeName, Future<void>? abortTrigger, }) async {
    // ignore: prefer_const_declarations
    final path = r'/api/practice/notes';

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
      'GET',
      queryParams,
      postBody,
      headerParams,
      formParams,
      contentTypes.isEmpty ? null : contentTypes.first,
      abortTrigger: abortTrigger,
    );
  }

  /// Messages this practice sent to the KVB, newest first
  ///
  /// Parameters:
  ///
  /// * [String] xPracticeName:
  ///   Ignored; the authenticated Bearer token supplies the practice identity.
  Future<List<PracticeNote>?> listOwnPracticeNotes({ String? xPracticeName, Future<void>? abortTrigger, }) async {
    final response = await listOwnPracticeNotesWithHttpInfo(xPracticeName: xPracticeName, abortTrigger: abortTrigger,);
    if (response.statusCode >= HttpStatus.badRequest) {
      throw ApiException(response.statusCode, await _decodeBodyBytes(response));
    }
    // When a remote server returns no body with a status of 204, we shall not decode it.
    // At the time of writing this, `dart:convert` will throw an "Unexpected end of input"
    // FormatException when trying to decode an empty string.
    if (response.body.isNotEmpty && response.statusCode != HttpStatus.noContent) {
      final responseBody = await _decodeBodyBytes(response);
      return (await apiClient.deserializeAsync(responseBody, 'List<PracticeNote>') as List)
        .cast<PracticeNote>()
        .toList(growable: false);

    }
    return null;
  }

  /// Practice app sends a free-text message to the KVB
  ///
  /// Note: This method returns the HTTP [Response].
  ///
  /// Parameters:
  ///
  /// * [PracticeNoteRequest] practiceNoteRequest (required):
  ///
  /// * [String] xPracticeName:
  ///   Ignored; the authenticated Bearer token supplies the practice identity.
  Future<Response> sendPracticeNoteWithHttpInfo(PracticeNoteRequest practiceNoteRequest, { String? xPracticeName, Future<void>? abortTrigger, }) async {
    // ignore: prefer_const_declarations
    final path = r'/api/practice/notes';

    // ignore: prefer_final_locals
    Object? postBody = practiceNoteRequest;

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

  /// Practice app sends a free-text message to the KVB
  ///
  /// Parameters:
  ///
  /// * [PracticeNoteRequest] practiceNoteRequest (required):
  ///
  /// * [String] xPracticeName:
  ///   Ignored; the authenticated Bearer token supplies the practice identity.
  Future<PracticeNote?> sendPracticeNote(PracticeNoteRequest practiceNoteRequest, { String? xPracticeName, Future<void>? abortTrigger, }) async {
    final response = await sendPracticeNoteWithHttpInfo(practiceNoteRequest, xPracticeName: xPracticeName, abortTrigger: abortTrigger,);
    if (response.statusCode >= HttpStatus.badRequest) {
      throw ApiException(response.statusCode, await _decodeBodyBytes(response));
    }
    // When a remote server returns no body with a status of 204, we shall not decode it.
    // At the time of writing this, `dart:convert` will throw an "Unexpected end of input"
    // FormatException when trying to decode an empty string.
    if (response.body.isNotEmpty && response.statusCode != HttpStatus.noContent) {
      return await apiClient.deserializeAsync(await _decodeBodyBytes(response), 'PracticeNote',) as PracticeNote;
    
    }
    return null;
  }
}
