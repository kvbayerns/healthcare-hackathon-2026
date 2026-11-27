package de.kvb.insthealthcom.api.model;

import de.kvb.insthealthcom.api.model.DisruptionKind;
import jakarta.validation.constraints.*;
import jakarta.validation.Valid;

import java.util.Objects;
import com.fasterxml.jackson.annotation.JsonProperty;
import com.fasterxml.jackson.annotation.JsonCreator;
import com.fasterxml.jackson.annotation.JsonValue;
import com.fasterxml.jackson.annotation.JsonTypeName;



@JsonTypeName("ReportDisruptionRequest")
@jakarta.annotation.Generated(value = "org.openapitools.codegen.languages.JavaJAXRSSpecServerCodegen", comments = "Generator version: 7.28.0")
public class ReportDisruptionRequest   {
  private DisruptionKind kind;
  private String note;
  private String clientId;

  public ReportDisruptionRequest() {
  }

  @JsonCreator
  public ReportDisruptionRequest(
    @JsonProperty(required = true, value = "kind") DisruptionKind kind
  ) {
    this.kind = kind;
  }

  /**
   **/
  public ReportDisruptionRequest kind(DisruptionKind kind) {
    this.kind = kind;
    return this;
  }

  
  @JsonProperty(required = true, value = "kind")
  @NotNull public DisruptionKind getKind() {
    return kind;
  }

  @JsonProperty(required = true, value = "kind")
  public void setKind(DisruptionKind kind) {
    this.kind = kind;
  }

  /**
   **/
  public ReportDisruptionRequest note(String note) {
    this.note = note;
    return this;
  }

  
  @JsonProperty("note")
   @Size(max=200)public String getNote() {
    return note;
  }

  @JsonProperty("note")
  public void setNote(String note) {
    this.note = note;
  }

  /**
   * Device-generated id; reporting the same clientId again returns the stored disruption (offline retry, S5)
   **/
  public ReportDisruptionRequest clientId(String clientId) {
    this.clientId = clientId;
    return this;
  }

  
  @JsonProperty("clientId")
   @Size(max=80)public String getClientId() {
    return clientId;
  }

  @JsonProperty("clientId")
  public void setClientId(String clientId) {
    this.clientId = clientId;
  }


  @Override
  public boolean equals(Object o) {
    if (this == o) {
      return true;
    }
    if (o == null || getClass() != o.getClass()) {
      return false;
    }
    ReportDisruptionRequest reportDisruptionRequest = (ReportDisruptionRequest) o;
    return Objects.equals(this.kind, reportDisruptionRequest.kind) &&
        Objects.equals(this.note, reportDisruptionRequest.note) &&
        Objects.equals(this.clientId, reportDisruptionRequest.clientId);
  }

  @Override
  public int hashCode() {
    return Objects.hash(kind, note, clientId);
  }

  @Override
  public String toString() {
    StringBuilder sb = new StringBuilder();
    sb.append("class ReportDisruptionRequest {\n");
    
    sb.append("    kind: ").append(toIndentedString(kind)).append("\n");
    sb.append("    note: ").append(toIndentedString(note)).append("\n");
    sb.append("    clientId: ").append(toIndentedString(clientId)).append("\n");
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
