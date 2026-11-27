package de.kvb.insthealthcom.api.model;

import de.kvb.insthealthcom.api.model.Status;
import jakarta.validation.constraints.*;
import jakarta.validation.Valid;

import java.util.Objects;
import com.fasterxml.jackson.annotation.JsonProperty;
import com.fasterxml.jackson.annotation.JsonCreator;
import com.fasterxml.jackson.annotation.JsonValue;
import com.fasterxml.jackson.annotation.JsonTypeName;



@JsonTypeName("CreateStatusRequest")
@jakarta.annotation.Generated(value = "org.openapitools.codegen.languages.JavaJAXRSSpecServerCodegen", comments = "Generator version: 7.28.0")
public class CreateStatusRequest   {
  private String practiceName;
  private Status status;
  private String message;

  public CreateStatusRequest() {
  }

  @JsonCreator
  public CreateStatusRequest(
    @JsonProperty(required = true, value = "practiceName") String practiceName,
    @JsonProperty(required = true, value = "status") Status status
  ) {
    this.practiceName = practiceName;
    this.status = status;
  }

  /**
   **/
  public CreateStatusRequest practiceName(String practiceName) {
    this.practiceName = practiceName;
    return this;
  }

  
  @JsonProperty(required = true, value = "practiceName")
  @NotNull  @Size(min=1,max=200)public String getPracticeName() {
    return practiceName;
  }

  @JsonProperty(required = true, value = "practiceName")
  public void setPracticeName(String practiceName) {
    this.practiceName = practiceName;
  }

  /**
   **/
  public CreateStatusRequest status(Status status) {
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
  public CreateStatusRequest message(String message) {
    this.message = message;
    return this;
  }

  
  @JsonProperty("message")
   @Size(max=255)public String getMessage() {
    return message;
  }

  @JsonProperty("message")
  public void setMessage(String message) {
    this.message = message;
  }


  @Override
  public boolean equals(Object o) {
    if (this == o) {
      return true;
    }
    if (o == null || getClass() != o.getClass()) {
      return false;
    }
    CreateStatusRequest createStatusRequest = (CreateStatusRequest) o;
    return Objects.equals(this.practiceName, createStatusRequest.practiceName) &&
        Objects.equals(this.status, createStatusRequest.status) &&
        Objects.equals(this.message, createStatusRequest.message);
  }

  @Override
  public int hashCode() {
    return Objects.hash(practiceName, status, message);
  }

  @Override
  public String toString() {
    StringBuilder sb = new StringBuilder();
    sb.append("class CreateStatusRequest {\n");
    
    sb.append("    practiceName: ").append(toIndentedString(practiceName)).append("\n");
    sb.append("    status: ").append(toIndentedString(status)).append("\n");
    sb.append("    message: ").append(toIndentedString(message)).append("\n");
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
