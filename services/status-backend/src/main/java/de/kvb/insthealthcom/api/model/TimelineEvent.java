package de.kvb.insthealthcom.api.model;

import jakarta.validation.constraints.*;
import jakarta.validation.Valid;

import java.util.Objects;
import com.fasterxml.jackson.annotation.JsonProperty;
import com.fasterxml.jackson.annotation.JsonCreator;
import com.fasterxml.jackson.annotation.JsonValue;
import com.fasterxml.jackson.annotation.JsonTypeName;



@JsonTypeName("TimelineEvent")
@jakarta.annotation.Generated(value = "org.openapitools.codegen.languages.JavaJAXRSSpecServerCodegen", comments = "Generator version: 7.28.0")
public class TimelineEvent   {
  private java.time.Instant at;
  private String type;
  private String text;
  private String detail;
  private Long durationSeconds;
  private Boolean ongoing;

  public TimelineEvent() {
  }

  @JsonCreator
  public TimelineEvent(
    @JsonProperty(required = true, value = "at") java.time.Instant at,
    @JsonProperty(required = true, value = "type") String type,
    @JsonProperty(required = true, value = "text") String text
  ) {
    this.at = at;
    this.type = type;
    this.text = text;
  }

  /**
   **/
  public TimelineEvent at(java.time.Instant at) {
    this.at = at;
    return this;
  }

  
  @JsonProperty(required = true, value = "at")
  @NotNull public java.time.Instant getAt() {
    return at;
  }

  @JsonProperty(required = true, value = "at")
  public void setAt(java.time.Instant at) {
    this.at = at;
  }

  /**
   * login, logout, offline, status, disruption, disruption_resolved, message, answer, no_answer, note
   **/
  public TimelineEvent type(String type) {
    this.type = type;
    return this;
  }

  
  @JsonProperty(required = true, value = "type")
  @NotNull public String getType() {
    return type;
  }

  @JsonProperty(required = true, value = "type")
  public void setType(String type) {
    this.type = type;
  }

  /**
   **/
  public TimelineEvent text(String text) {
    this.text = text;
    return this;
  }

  
  @JsonProperty(required = true, value = "text")
  @NotNull public String getText() {
    return text;
  }

  @JsonProperty(required = true, value = "text")
  public void setText(String text) {
    this.text = text;
  }

  /**
   **/
  public TimelineEvent detail(String detail) {
    this.detail = detail;
    return this;
  }

  
  @JsonProperty("detail")
  public String getDetail() {
    return detail;
  }

  @JsonProperty("detail")
  public void setDetail(String detail) {
    this.detail = detail;
  }

  /**
   * Offline period length, disruption duration, response time or how long a reply has been missing
   **/
  public TimelineEvent durationSeconds(Long durationSeconds) {
    this.durationSeconds = durationSeconds;
    return this;
  }

  
  @JsonProperty("durationSeconds")
  public Long getDurationSeconds() {
    return durationSeconds;
  }

  @JsonProperty("durationSeconds")
  public void setDurationSeconds(Long durationSeconds) {
    this.durationSeconds = durationSeconds;
  }

  /**
   **/
  public TimelineEvent ongoing(Boolean ongoing) {
    this.ongoing = ongoing;
    return this;
  }

  
  @JsonProperty("ongoing")
  public Boolean getOngoing() {
    return ongoing;
  }

  @JsonProperty("ongoing")
  public void setOngoing(Boolean ongoing) {
    this.ongoing = ongoing;
  }


  @Override
  public boolean equals(Object o) {
    if (this == o) {
      return true;
    }
    if (o == null || getClass() != o.getClass()) {
      return false;
    }
    TimelineEvent timelineEvent = (TimelineEvent) o;
    return Objects.equals(this.at, timelineEvent.at) &&
        Objects.equals(this.type, timelineEvent.type) &&
        Objects.equals(this.text, timelineEvent.text) &&
        Objects.equals(this.detail, timelineEvent.detail) &&
        Objects.equals(this.durationSeconds, timelineEvent.durationSeconds) &&
        Objects.equals(this.ongoing, timelineEvent.ongoing);
  }

  @Override
  public int hashCode() {
    return Objects.hash(at, type, text, detail, durationSeconds, ongoing);
  }

  @Override
  public String toString() {
    StringBuilder sb = new StringBuilder();
    sb.append("class TimelineEvent {\n");
    
    sb.append("    at: ").append(toIndentedString(at)).append("\n");
    sb.append("    type: ").append(toIndentedString(type)).append("\n");
    sb.append("    text: ").append(toIndentedString(text)).append("\n");
    sb.append("    detail: ").append(toIndentedString(detail)).append("\n");
    sb.append("    durationSeconds: ").append(toIndentedString(durationSeconds)).append("\n");
    sb.append("    ongoing: ").append(toIndentedString(ongoing)).append("\n");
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
