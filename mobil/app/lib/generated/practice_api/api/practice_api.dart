//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//
// @dart=2.18

// ignore_for_file: unused_element, unused_import
// ignore_for_file: always_put_required_named_parameters_first
// ignore_for_file: constant_identifier_names
// ignore_for_file: lines_longer_than_80_chars

part of openapi.api;


class PracticeApi {
  PracticeApi([ApiClient? apiClient]) : apiClient = apiClient ?? defaultApiClient;

  final ApiClient apiClient;

  /// Answer a survey (one answer per practice, shared by all its devices)
  ///
  /// Note: This method returns the HTTP [Response].
  ///
  /// Parameters:
  ///
  /// * [String] id (required):
  ///
  /// * [AnswerRequest] answerRequest (required):
  ///
  /// * [String] xPracticeName:
  ///   Ignored; the authenticated Bearer token supplies the practice identity.
  Future<Response> answerPracticeMessageWithHttpInfo(String id, AnswerRequest answerRequest, { String? xPracticeName, Future<void>? abortTrigger, }) async {
    // ignore: prefer_const_declarations
    final path = r'/api/practice/messages/{id}/answers'
      .replaceAll('{id}', id);

    // ignore: prefer_final_locals
    Object? postBody = answerRequest;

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

  /// Answer a survey (one answer per practice, shared by all its devices)
  ///
  /// Parameters:
  ///
  /// * [String] id (required):
  ///
  /// * [AnswerRequest] answerRequest (required):
  ///
  /// * [String] xPracticeName:
  ///   Ignored; the authenticated Bearer token supplies the practice identity.
  Future<void> answerPracticeMessage(String id, AnswerRequest answerRequest, { String? xPracticeName, Future<void>? abortTrigger, }) async {
    final response = await answerPracticeMessageWithHttpInfo(id, answerRequest, xPracticeName: xPracticeName, abortTrigger: abortTrigger,);
    if (response.statusCode >= HttpStatus.badRequest) {
      throw ApiException(response.statusCode, await _decodeBodyBytes(response));
    }
  }

  /// Messages addressed to this practice or to all, newest first
  ///
  /// Note: This method returns the HTTP [Response].
  ///
  /// Parameters:
  ///
  /// * [String] xPracticeName:
  ///   Ignored; the authenticated Bearer token supplies the practice identity.
  Future<Response> listPracticeMessagesWithHttpInfo({ String? xPracticeName, Future<void>? abortTrigger, }) async {
    // ignore: prefer_const_declarations
    final path = r'/api/practice/messages';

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

  /// Messages addressed to this practice or to all, newest first
  ///
  /// Parameters:
  ///
  /// * [String] xPracticeName:
  ///   Ignored; the authenticated Bearer token supplies the practice identity.
  Future<List<PracticeMessage>?> listPracticeMessages({ String? xPracticeName, Future<void>? abortTrigger, }) async {
    final response = await listPracticeMessagesWithHttpInfo(xPracticeName: xPracticeName, abortTrigger: abortTrigger,);
    if (response.statusCode >= HttpStatus.badRequest) {
      throw ApiException(response.statusCode, await _decodeBodyBytes(response));
    }
    // When a remote server returns no body with a status of 204, we shall not decode it.
    // At the time of writing this, `dart:convert` will throw an "Unexpected end of input"
    // FormatException when trying to decode an empty string.
    if (response.body.isNotEmpty && response.statusCode != HttpStatus.noContent) {
      final responseBody = await _decodeBodyBytes(response);
      return (await apiClient.deserializeAsync(responseBody, 'List<PracticeMessage>') as List)
        .cast<PracticeMessage>()
        .toList(growable: false);

    }
    return null;
  }
}
