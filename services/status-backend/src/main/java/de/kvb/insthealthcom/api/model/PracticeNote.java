package de.kvb.insthealthcom.api.model;

import jakarta.validation.constraints.*;
import jakarta.validation.Valid;

import java.util.Objects;
import com.fasterxml.jackson.annotation.JsonProperty;
import com.fasterxml.jackson.annotation.JsonCreator;
import com.fasterxml.jackson.annotation.JsonValue;
import com.fasterxml.jackson.annotation.JsonTypeName;



@JsonTypeName("PracticeNote")
@jakarta.annotation.Generated(value = "org.openapitools.codegen.languages.JavaJAXRSSpecServerCodegen", comments = "Generator version: 7.28.0")
public class PracticeNote   {
  private String id;
  private String practiceName;
  private String text;
  private java.time.Instant sentAt;
  private Boolean read;

  public PracticeNote() {
  }

  @JsonCreator
  public PracticeNote(
    @JsonProperty(required = true, value = "id") String id,
    @JsonProperty(required = true, value = "practiceName") String practiceName,
    @JsonProperty(required = true, value = "text") String text,
    @JsonProperty(required = true, value = "sentAt") java.time.Instant sentAt,
    @JsonProperty(required = true, value = "read") Boolean read
  ) {
    this.id = id;
    this.practiceName = practiceName;
    this.text = text;
    this.sentAt = sentAt;
    this.read = read;
  }

  /**
   **/
  public PracticeNote id(String id) {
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
  public PracticeNote practiceName(String practiceName) {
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
  public PracticeNote text(String text) {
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
  public PracticeNote sentAt(java.time.Instant sentAt) {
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
   * Whether the KVB has read it.
   **/
  public PracticeNote read(Boolean read) {
    this.read = read;
    return this;
  }

  
  @JsonProperty(required = true, value = "read")
  @NotNull public Boolean getRead() {
    return read;
  }

  @JsonProperty(required = true, value = "read")
  public void setRead(Boolean read) {
    this.read = read;
  }


  @Override
  public boolean equals(Object o) {
    if (this == o) {
      return true;
    }
    if (o == null || getClass() != o.getClass()) {
      return false;
    }
    PracticeNote practiceNote = (PracticeNote) o;
    return Objects.equals(this.id, practiceNote.id) &&
        Objects.equals(this.practiceName, practiceNote.practiceName) &&
        Objects.equals(this.text, practiceNote.text) &&
        Objects.equals(this.sentAt, practiceNote.sentAt) &&
        Objects.equals(this.read, practiceNote.read);
  }

  @Override
  public int hashCode() {
    return Objects.hash(id, practiceName, text, sentAt, read);
  }

  @Override
  public String toString() {
    StringBuilder sb = new StringBuilder();
    sb.append("class PracticeNote {\n");
    
    sb.append("    id: ").append(toIndentedString(id)).append("\n");
    sb.append("    practiceName: ").append(toIndentedString(practiceName)).append("\n");
    sb.append("    text: ").append(toIndentedString(text)).append("\n");
    sb.append("    sentAt: ").append(toIndentedString(sentAt)).append("\n");
    sb.append("    read: ").append(toIndentedString(read)).append("\n");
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
