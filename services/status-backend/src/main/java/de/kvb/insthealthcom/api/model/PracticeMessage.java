package de.kvb.insthealthcom.api.model;

import de.kvb.insthealthcom.api.model.MessageType;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import jakarta.validation.constraints.*;
import jakarta.validation.Valid;

import java.util.Objects;
import com.fasterxml.jackson.annotation.JsonProperty;
import com.fasterxml.jackson.annotation.JsonCreator;
import com.fasterxml.jackson.annotation.JsonValue;
import com.fasterxml.jackson.annotation.JsonTypeName;



@JsonTypeName("PracticeMessage")
@jakarta.annotation.Generated(value = "org.openapitools.codegen.languages.JavaJAXRSSpecServerCodegen", comments = "Generator version: 7.28.0")
public class PracticeMessage   {
  private String id;
  private MessageType type;
  private String title;
  private String body;
  private java.time.Instant sentAt;
  private List<String> options = new ArrayList<>();
  private String answer;

  public PracticeMessage() {
  }

  @JsonCreator
  public PracticeMessage(
    @JsonProperty(required = true, value = "id") String id,
    @JsonProperty(required = true, value = "type") MessageType type,
    @JsonProperty(required = true, value = "title") String title,
    @JsonProperty(required = true, value = "body") String body,
    @JsonProperty(required = true, value = "sentAt") java.time.Instant sentAt,
    @JsonProperty(required = true, value = "options") List<String> options,
    @JsonProperty(required = true, value = "answer") String answer
  ) {
    this.id = id;
    this.type = type;
    this.title = title;
    this.body = body;
    this.sentAt = sentAt;
    this.options = options;
    this.answer = answer;
  }

  /**
   **/
  public PracticeMessage id(String id) {
    this.id = id;
    return this;
  }

  
  @JsonProperty(required = true, value = "id")
  @NotNull public String getId() {
    return id;
  }

  @JsonProperty(required = true, value = "id")
  public void setId(String id) {
    this.id = id;
  }

  /**
   **/
  public PracticeMessage type(MessageType type) {
    this.type = type;
    return this;
  }

  
  @JsonProperty(required = true, value = "type")
  @NotNull public MessageType getType() {
    return type;
  }

  @JsonProperty(required = true, value = "type")
  public void setType(MessageType type) {
    this.type = type;
  }

  /**
   **/
  public PracticeMessage title(String title) {
    this.title = title;
    return this;
  }

  
  @JsonProperty(required = true, value = "title")
  @NotNull public String getTitle() {
    return title;
  }

  @JsonProperty(required = true, value = "title")
  public void setTitle(String title) {
    this.title = title;
  }

  /**
   **/
  public PracticeMessage body(String body) {
    this.body = body;
    return this;
  }

  
  @JsonProperty(required = true, value = "body")
  @NotNull public String getBody() {
    return body;
  }

  @JsonProperty(required = true, value = "body")
  public void setBody(String body) {
    this.body = body;
  }

  /**
   **/
  public PracticeMessage sentAt(java.time.Instant sentAt) {
    this.sentAt = sentAt;
    return this;
  }

  
  @JsonProperty(required = true, value = "sentAt")
  @NotNull public java.time.Instant getSentAt() {
    return sentAt;
  }

  @JsonProperty(required = true, value = "sentAt")
  public void setSentAt(java.time.Instant sentAt) {
    this.sentAt = sentAt;
  }

  /**
   * Empty for INFO.
   **/
  public PracticeMessage options(List<String> options) {
    this.options = options;
    return this;
  }

  
  @JsonProperty(required = true, value = "options")
  @NotNull public List<String> getOptions() {
    return options;
  }

  @JsonProperty(required = true, value = "options")
  public void setOptions(List<String> options) {
    this.options = options;
  }

  public PracticeMessage addOptionsItem(String optionsItem) {
    if (this.options == null) {
      this.options = new ArrayList<>();
    }

    this.options.add(optionsItem);
    return this;
  }

  public PracticeMessage removeOptionsItem(String optionsItem) {
    if (optionsItem != null && this.options != null) {
      this.options.remove(optionsItem);
    }

    return this;
  }
  /**
   * This practice&#39;s answer; null while open.
   **/
  public PracticeMessage answer(String answer) {
    this.answer = answer;
    return this;
  }

  
  @JsonProperty(required = true, value = "answer")
  @NotNull public String getAnswer() {
    return answer;
  }

  @JsonProperty(required = true, value = "answer")
  public void setAnswer(String answer) {
    this.answer = answer;
  }


  @Override
  public boolean equals(Object o) {
    if (this == o) {
      return true;
    }
    if (o == null || getClass() != o.getClass()) {
      return false;
    }
    PracticeMessage practiceMessage = (PracticeMessage) o;
    return Objects.equals(this.id, practiceMessage.id) &&
        Objects.equals(this.type, practiceMessage.type) &&
        Objects.equals(this.title, practiceMessage.title) &&
        Objects.equals(this.body, practiceMessage.body) &&
        Objects.equals(this.sentAt, practiceMessage.sentAt) &&
        Objects.equals(this.options, practiceMessage.options) &&
        Objects.equals(this.answer, practiceMessage.answer);
  }

  @Override
  public int hashCode() {
    return Objects.hash(id, type, title, body, sentAt, options, answer);
  }

  @Override
  public String toString() {
    StringBuilder sb = new StringBuilder();
    sb.append("class PracticeMessage {\n");
    
    sb.append("    id: ").append(toIndentedString(id)).append("\n");
    sb.append("    type: ").append(toIndentedString(type)).append("\n");
    sb.append("    title: ").append(toIndentedString(title)).append("\n");
    sb.append("    body: ").append(toIndentedString(body)).append("\n");
    sb.append("    sentAt: ").append(toIndentedString(sentAt)).append("\n");
    sb.append("    options: ").append(toIndentedString(options)).append("\n");
    sb.append("    answer: ").append(toIndentedString(answer)).append("\n");
    sb.append("}");
    return sb.toString();
  }

  /**
   * Convert the given object to string with each line indented by 4 spaces
   * (except the first line).
   */
  private String toIndentedString(Object o) {
    return o == null ? "null" : o.toString().replace("\n", "\n    ");
  }


}
