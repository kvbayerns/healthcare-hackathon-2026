package de.kvb.insthealthcom.api.model;

import jakarta.validation.constraints.*;
import jakarta.validation.Valid;

import java.util.Objects;
import com.fasterxml.jackson.annotation.JsonProperty;
import com.fasterxml.jackson.annotation.JsonCreator;
import com.fasterxml.jackson.annotation.JsonValue;
import com.fasterxml.jackson.annotation.JsonTypeName;



@JsonTypeName("AnswerRow")
@jakarta.annotation.Generated(value = "org.openapitools.codegen.languages.JavaJAXRSSpecServerCodegen", comments = "Generator version: 7.28.0")
public class AnswerRow   {
  private String practiceName;
  private String answer;
  private java.time.Instant answeredAt;

  public AnswerRow() {
  }

  @JsonCreator
  public AnswerRow(
    @JsonProperty(required = true, value = "practiceName") String practiceName,
    @JsonProperty(required = true, value = "answer") String answer,
    @JsonProperty(required = true, value = "answeredAt") java.time.Instant answeredAt
  ) {
    this.practiceName = practiceName;
    this.answer = answer;
    this.answeredAt = answeredAt;
  }

  /**
   **/
  public AnswerRow practiceName(String practiceName) {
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
  public AnswerRow answer(String answer) {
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

  /**
   **/
  public AnswerRow answeredAt(java.time.Instant answeredAt) {
    this.answeredAt = answeredAt;
    return this;
  }

  
  @JsonProperty(required = true, value = "answeredAt")
  @NotNull public java.time.Instant getAnsweredAt() {
    return answeredAt;
  }

  @JsonProperty(required = true, value = "answeredAt")
  public void setAnsweredAt(java.time.Instant answeredAt) {
    this.answeredAt = answeredAt;
  }


  @Override
  public boolean equals(Object o) {
    if (this == o) {
      return true;
    }
    if (o == null || getClass() != o.getClass()) {
      return false;
    }
    AnswerRow answerRow = (AnswerRow) o;
    return Objects.equals(this.practiceName, answerRow.practiceName) &&
        Objects.equals(this.answer, answerRow.answer) &&
        Objects.equals(this.answeredAt, answerRow.answeredAt);
  }

  @Override
  public int hashCode() {
    return Objects.hash(practiceName, answer, answeredAt);
  }

  @Override
  public String toString() {
    StringBuilder sb = new StringBuilder();
    sb.append("class AnswerRow {\n");
    
    sb.append("    practiceName: ").append(toIndentedString(practiceName)).append("\n");
    sb.append("    answer: ").append(toIndentedString(answer)).append("\n");
    sb.append("    answeredAt: ").append(toIndentedString(answeredAt)).append("\n");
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
