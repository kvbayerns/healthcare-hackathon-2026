package de.kvb.insthealthcom.api.model;

import de.kvb.insthealthcom.api.model.Status;
import jakarta.validation.constraints.*;
import jakarta.validation.Valid;

import java.util.Objects;
import com.fasterxml.jackson.annotation.JsonProperty;
import com.fasterxml.jackson.annotation.JsonCreator;
import com.fasterxml.jackson.annotation.JsonValue;
import com.fasterxml.jackson.annotation.JsonTypeName;



@JsonTypeName("PracticeStatus")
@jakarta.annotation.Generated(value = "org.openapitools.codegen.languages.JavaJAXRSSpecServerCodegen", comments = "Generator version: 7.28.0")
public class PracticeStatus   {
  private Long id;
  private String practiceName;
  private Status status;
  private String message;
  private java.time.Instant updatedAt;

  public PracticeStatus() {
  }

  @JsonCreator
  public PracticeStatus(
    @JsonProperty(required = true, value = "id") Long id,
    @JsonProperty(required = true, value = "practiceName") String practiceName,
    @JsonProperty(required = true, value = "status") Status status,
    @JsonProperty(required = true, value = "message") String message,
    @JsonProperty(required = true, value = "updatedAt") java.time.Instant updatedAt
  ) {
    this.id = id;
    this.practiceName = practiceName;
    this.status = status;
    this.message = message;
    this.updatedAt = updatedAt;
  }

  /**
   **/
  public PracticeStatus id(Long id) {
    this.id = id;
    return this;
  }

  
  @JsonProperty(required = true, value = "id")
  @NotNull public Long getId() {
    return id;
  }

  @JsonProperty(required = true, value = "id")
  public void setId(Long id) {
    this.id = id;
  }

  /**
   **/
  public PracticeStatus practiceName(String practiceName) {
    this.practiceName = practiceName;
    return this;
  }

  
  @JsonProperty(required = true, value = "practiceName")
  @NotNull public String getPracticeName() {
    return practiceName;
  }

  @JsonProperty(required = true, value = "practiceName")
  public void setPracticeName(String practiceName) {
    this.practiceName = practiceName;
  }

  /**
   **/
  public PracticeStatus status(Status status) {
    this.status = status;
    return this;
  }

  
  @JsonProperty(required = true, value = "status")
  @NotNull public Status getStatus() {
    return status;
  }

  @JsonProperty(required = true, value = "status")
  public void setStatus(Status status) {
    this.status = status;
  }

  /**
   **/
  public PracticeStatus message(String message) {
    this.message = message;
    return this;
  }

  
  @JsonProperty(required = true, value = "message")
  @NotNull public String getMessage() {
    return message;
  }

  @JsonProperty(required = true, value = "message")
  public void setMessage(String message) {
    this.message = message;
  }

  /**
   **/
  public PracticeStatus updatedAt(java.time.Instant updatedAt) {
    this.updatedAt = updatedAt;
    return this;
  }

  
  @JsonProperty(required = true, value = "updatedAt")
  @NotNull public java.time.Instant getUpdatedAt() {
    return updatedAt;
  }

  @JsonProperty(required = true, value = "updatedAt")
  public void setUpdatedAt(java.time.Instant updatedAt) {
    this.updatedAt = updatedAt;
  }


  @Override
  public boolean equals(Object o) {
    if (this == o) {
      return true;
    }
    if (o == null || getClass() != o.getClass()) {
      return false;
    }
    PracticeStatus practiceStatus = (PracticeStatus) o;
    return Objects.equals(this.id, practiceStatus.id) &&
        Objects.equals(this.practiceName, practiceStatus.practiceName) &&
        Objects.equals(this.status, practiceStatus.status) &&
        Objects.equals(this.message, practiceStatus.message) &&
        Objects.equals(this.updatedAt, practiceStatus.updatedAt);
  }

  @Override
  public int hashCode() {
    return Objects.hash(id, practiceName, status, message, updatedAt);
  }

  @Override
  public String toString() {
    StringBuilder sb = new StringBuilder();
    sb.append("class PracticeStatus {\n");
    
    sb.append("    id: ").append(toIndentedString(id)).append("\n");
    sb.append("    practiceName: ").append(toIndentedString(practiceName)).append("\n");
    sb.append("    status: ").append(toIndentedString(status)).append("\n");
    sb.append("    message: ").append(toIndentedString(message)).append("\n");
    sb.append("    updatedAt: ").append(toIndentedString(updatedAt)).append("\n");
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
