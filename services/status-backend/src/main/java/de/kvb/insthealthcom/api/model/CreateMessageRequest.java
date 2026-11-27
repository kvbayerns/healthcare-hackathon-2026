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

/**
 * A SURVEY requires &#x60;options&#x60;; an INFO message must not have any.
 **/

@JsonTypeName("CreateMessageRequest")
@jakarta.annotation.Generated(value = "org.openapitools.codegen.languages.JavaJAXRSSpecServerCodegen", comments = "Generator version: 7.28.0")
public class CreateMessageRequest   {
  private MessageType type;
  private String title;
  private String body;
  private List<@Size(min = 1, max = 60)String> options = new ArrayList<>();
  private List<@Size(min = 1, max = 200)String> recipients;
  private Target target;

  public CreateMessageRequest() {
  }

  @JsonCreator
  public CreateMessageRequest(
    @JsonProperty(required = true, value = "type") MessageType type,
    @JsonProperty(required = true, value = "title") String title
  ) {
    this.type = type;
    this.title = title;
  }

  /**
   **/
  public CreateMessageRequest type(MessageType type) {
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
  public CreateMessageRequest title(String title) {
    this.title = title;
    return this;
  }

  
  @JsonProperty(required = true, value = "title")
  @NotNull  @Size(min=1,max=120)public String getTitle() {
    return title;
  }

  @JsonProperty(required = true, value = "title")
  public void setTitle(String title) {
    this.title = title;
  }

  /**
   **/
  public CreateMessageRequest body(String body) {
    this.body = body;
    return this;
  }

  
  @JsonProperty("body")
   @Size(max=2000)public String getBody() {
    return body;
  }

  @JsonProperty("body")
  public void setBody(String body) {
    this.body = body;
  }

  /**
   * SURVEY only, 2 to 6 distinct values.
   **/
  public CreateMessageRequest options(List<@Size(min = 1, max = 60)String> options) {
    this.options = options;
    return this;
  }

  
  @JsonProperty("options")
   @Size(max=6)public List< @Size(min=1,max=60)String> getOptions() {
    return options;
  }

  @JsonProperty("options")
  public void setOptions(List<@Size(min = 1, max = 60)String> options) {
    this.options = options;
  }

  public CreateMessageRequest addOptionsItem(String optionsItem) {
    if (this.options == null) {
      this.options = new ArrayList<>();
    }

    this.options.add(optionsItem);
    return this;
  }

  public CreateMessageRequest removeOptionsItem(String optionsItem) {
    if (optionsItem != null && this.options != null) {
      this.options.remove(optionsItem);
    }

    return this;
  }
  /**
   * Omit to send to all practices. The list is frozen at send time.
   **/
  public CreateMessageRequest recipients(List<@Size(min = 1, max = 200)String> recipients) {
    this.recipients = recipients;
    return this;
  }

  
  @JsonProperty("recipients")
   @Size(min=1,max=20000)public List< @Size(min=1,max=200)String> getRecipients() {
    return recipients;
  }

  @JsonProperty("recipients")
  public void setRecipients(List<@Size(min = 1, max = 200)String> recipients) {
    this.recipients = recipients;
  }

  public CreateMessageRequest addRecipientsItem(String recipientsItem) {
    if (this.recipients == null) {
      this.recipients = new ArrayList<>();
    }

    this.recipients.add(recipientsItem);
    return this;
  }

  public CreateMessageRequest removeRecipientsItem(String recipientsItem) {
    if (recipientsItem != null && this.recipients != null) {
      this.recipients.remove(recipientsItem);
    }

    return this;
  }
  /**
   **/
  public CreateMessageRequest target(Target target) {
    this.target = target;
    return this;
  }

  
  @JsonProperty("target")
  @Valid public Target getTarget() {
    return target;
  }

  @JsonProperty("target")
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
    CreateMessageRequest createMessageRequest = (CreateMessageRequest) o;
    return Objects.equals(this.type, createMessageRequest.type) &&
        Objects.equals(this.title, createMessageRequest.title) &&
        Objects.equals(this.body, createMessageRequest.body) &&
        Objects.equals(this.options, createMessageRequest.options) &&
        Objects.equals(this.recipients, createMessageRequest.recipients) &&
        Objects.equals(this.target, createMessageRequest.target);
  }

  @Override
  public int hashCode() {
    return Objects.hash(type, title, body, options, recipients, target);
  }

  @Override
  public String toString() {
    StringBuilder sb = new StringBuilder();
    sb.append("class CreateMessageRequest {\n");
    
    sb.append("    type: ").append(toIndentedString(type)).append("\n");
    sb.append("    title: ").append(toIndentedString(title)).append("\n");
    sb.append("    body: ").append(toIndentedString(body)).append("\n");
    sb.append("    options: ").append(toIndentedString(options)).append("\n");
    sb.append("    recipients: ").append(toIndentedString(recipients)).append("\n");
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
