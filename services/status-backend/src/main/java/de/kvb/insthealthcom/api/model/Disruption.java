package de.kvb.insthealthcom.api.model;

import de.kvb.insthealthcom.api.model.DisruptionKind;
import jakarta.validation.constraints.*;
import jakarta.validation.Valid;

import java.util.Objects;
import com.fasterxml.jackson.annotation.JsonProperty;
import com.fasterxml.jackson.annotation.JsonCreator;
import com.fasterxml.jackson.annotation.JsonValue;
import com.fasterxml.jackson.annotation.JsonTypeName;



@JsonTypeName("Disruption")
@jakarta.annotation.Generated(value = "org.openapitools.codegen.languages.JavaJAXRSSpecServerCodegen", comments = "Generator version: 7.28.0")
public class Disruption   {
  private String id;
  private String practiceName;
  private DisruptionKind kind;
  private String note;
  private java.time.Instant reportedAt;
  private java.time.Instant resolvedAt;
  private String resolvedBy;

  public Disruption() {
  }

  @JsonCreator
  public Disruption(
    @JsonProperty(required = true, value = "id") String id,
    @JsonProperty(required = true, value = "practiceName") String practiceName,
    @JsonProperty(required = true, value = "kind") DisruptionKind kind,
    @JsonProperty(required = true, value = "reportedAt") java.time.Instant reportedAt
  ) {
    this.id = id;
    this.practiceName = practiceName;
    this.kind = kind;
    this.reportedAt = reportedAt;
  }

  /**
   **/
  public Disruption id(String id) {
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
  public Disruption practiceName(String practiceName) {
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
  public Disruption kind(DisruptionKind kind) {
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
  public Disruption note(String note) {
    this.note = note;
    return this;
  }

  
  @JsonProperty("note")
  public String getNote() {
    return note;
  }

  @JsonProperty("note")
  public void setNote(String note) {
    this.note = note;
  }

  /**
   **/
  public Disruption reportedAt(java.time.Instant reportedAt) {
    this.reportedAt = reportedAt;
    return this;
  }

  
  @JsonProperty(required = true, value = "reportedAt")
  @NotNull public java.time.Instant getReportedAt() {
    return reportedAt;
  }

  @JsonProperty(required = true, value = "reportedAt")
  public void setReportedAt(java.time.Instant reportedAt) {
    this.reportedAt = reportedAt;
  }

  /**
   **/
  public Disruption resolvedAt(java.time.Instant resolvedAt) {
    this.resolvedAt = resolvedAt;
    return this;
  }

  
  @JsonProperty("resolvedAt")
  public java.time.Instant getResolvedAt() {
    return resolvedAt;
  }

  @JsonProperty("resolvedAt")
  public void setResolvedAt(java.time.Instant resolvedAt) {
    this.resolvedAt = resolvedAt;
  }

  /**
   * &#x60;practice&#x60; or &#x60;kvb&#x60;
   **/
  public Disruption resolvedBy(String resolvedBy) {
    this.resolvedBy = resolvedBy;
    return this;
  }

  
  @JsonProperty("resolvedBy")
  public String getResolvedBy() {
    return resolvedBy;
  }

  @JsonProperty("resolvedBy")
  public void setResolvedBy(String resolvedBy) {
    this.resolvedBy = resolvedBy;
  }


  @Override
  public boolean equals(Object o) {
    if (this == o) {
      return true;
    }
    if (o == null || getClass() != o.getClass()) {
      return false;
    }
    Disruption disruption = (Disruption) o;
    return Objects.equals(this.id, disruption.id) &&
        Objects.equals(this.practiceName, disruption.practiceName) &&
        Objects.equals(this.kind, disruption.kind) &&
        Objects.equals(this.note, disruption.note) &&
        Objects.equals(this.reportedAt, disruption.reportedAt) &&
        Objects.equals(this.resolvedAt, disruption.resolvedAt) &&
        Objects.equals(this.resolvedBy, disruption.resolvedBy);
  }

  @Override
  public int hashCode() {
    return Objects.hash(id, practiceName, kind, note, reportedAt, resolvedAt, resolvedBy);
  }

  @Override
  public String toString() {
    StringBuilder sb = new StringBuilder();
    sb.append("class Disruption {\n");
    
    sb.append("    id: ").append(toIndentedString(id)).append("\n");
    sb.append("    practiceName: ").append(toIndentedString(practiceName)).append("\n");
    sb.append("    kind: ").append(toIndentedString(kind)).append("\n");
    sb.append("    note: ").append(toIndentedString(note)).append("\n");
    sb.append("    reportedAt: ").append(toIndentedString(reportedAt)).append("\n");
    sb.append("    resolvedAt: ").append(toIndentedString(resolvedAt)).append("\n");
    sb.append("    resolvedBy: ").append(toIndentedString(resolvedBy)).append("\n");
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
