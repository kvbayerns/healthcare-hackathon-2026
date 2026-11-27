package de.kvb.insthealthcom.api.model;

import de.kvb.insthealthcom.api.model.MessageType;
import de.kvb.insthealthcom.api.model.Target;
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



@JsonTypeName("MessageSummary")
@jakarta.annotation.Generated(value = "org.openapitools.codegen.languages.JavaJAXRSSpecServerCodegen", comments = "Generator version: 7.28.0")
public class MessageSummary   {
  private String id;
  private MessageType type;
  private String title;
  private String body;
  private java.time.Instant sentAt;
  private List<String> options = new ArrayList<>();
  private Integer recipients;
  private Long answered;
  private Target target;

  public MessageSummary() {
  }

  @JsonCreator
  public MessageSummary(
    @JsonProperty(required = true, value = "id") String id,
    @JsonProperty(required = true, value = "type") MessageType type,
    @JsonProperty(required = true, value = "title") String title,
    @JsonProperty(required = true, value = "body") String body,
    @JsonProperty(required = true, value = "sentAt") java.time.Instant sentAt,
    @JsonProperty(required = true, value = "options") List<String> options,
    @JsonProperty(required = true, value = "recipients") Integer recipients,
    @JsonProperty(required = true, value = "answered") Long answered,
    @JsonProperty(required = true, value = "target") Target target
  ) {
    this.id = id;
    this.type = type;
    this.title = title;
    this.body = body;
    this.sentAt = sentAt;
    this.options = options;
    this.recipients = recipients;
    this.answered = answered;
    this.target = target;
  }

  /**
   **/
  public MessageSummary id(String id) {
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
  public MessageSummary type(MessageType type) {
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
  public MessageSummary title(String title) {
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
  public MessageSummary body(String body) {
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
  public MessageSummary sentAt(java.time.Instant sentAt) {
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
   **/
  public MessageSummary options(List<String> options) {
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

  public MessageSummary addOptionsItem(String optionsItem) {
    if (this.options == null) {
      this.options = new ArrayList<>();
    }

    this.options.add(optionsItem);
    return this;
  }

  public MessageSummary removeOptionsItem(String optionsItem) {
    if (optionsItem != null && this.options != null) {
      this.options.remove(optionsItem);
    }

    return this;
  }
  /**
   * Number of recipients; null &#x3D; all practices.
   **/
  public MessageSummary recipients(Integer recipients) {
    this.recipients = recipients;
    return this;
  }

  
  @JsonProperty(required = true, value = "recipients")
  @NotNull public Integer getRecipients() {
    return recipients;
  }

  @JsonProperty(required = true, value = "recipients")
  public void setRecipients(Integer recipients) {
    this.recipients = recipients;
  }

  /**
   **/
  public MessageSummary answered(Long answered) {
    this.answered = answered;
    return this;
  }

  
  @JsonProperty(required = true, value = "answered")
  @NotNull public Long getAnswered() {
    return answered;
  }

  @JsonProperty(required = true, value = "answered")
  public void setAnswered(Long answered) {
    this.answered = answered;
  }

  /**
   **/
  public MessageSummary target(Target target) {
    this.target = target;
    return this;
  }

  
  @JsonProperty(required = true, value = "target")
  @NotNull @Valid public Target getTarget() {
    return target;
  }

  @JsonProperty(required = true, value = "target")
  public void setTarget(Target target) {
    this.target = target;
  }


  @Override
  public boolean equals(Object o) {
    if (this == o) {
      return true;
    }
    if (o == null || getClass() != o.getClass()) {
      return false;
    }
    MessageSummary messageSummary = (MessageSummary) o;
    return Objects.equals(this.id, messageSummary.id) &&
        Objects.equals(this.type, messageSummary.type) &&
        Objects.equals(this.title, messageSummary.title) &&
        Objects.equals(this.body, messageSummary.body) &&
        Objects.equals(this.sentAt, messageSummary.sentAt) &&
        Objects.equals(this.options, messageSummary.options) &&
        Objects.equals(this.recipients, messageSummary.recipients) &&
        Objects.equals(this.answered, messageSummary.answered) &&
        Objects.equals(this.target, messageSummary.target);
  }

  @Override
  public int hashCode() {
    return Objects.hash(id, type, title, body, sentAt, options, recipients, answered, target);
  }

  @Override
  public String toString() {
    StringBuilder sb = new StringBuilder();
    sb.append("class MessageSummary {\n");
    
    sb.append("    id: ").append(toIndentedString(id)).append("\n");
    sb.append("    type: ").append(toIndentedString(type)).append("\n");
    sb.append("    title: ").append(toIndentedString(title)).append("\n");
    sb.append("    body: ").append(toIndentedString(body)).append("\n");
    sb.append("    sentAt: ").append(toIndentedString(sentAt)).append("\n");
    sb.append("    options: ").append(toIndentedString(options)).append("\n");
    sb.append("    recipients: ").append(toIndentedString(recipients)).append("\n");
    sb.append("    answered: ").append(toIndentedString(answered)).append("\n");
    sb.append("    target: ").append(toIndentedString(target)).append("\n");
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
