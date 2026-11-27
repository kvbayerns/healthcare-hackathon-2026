package de.kvb.insthealthcom.api.model;

import de.kvb.insthealthcom.api.model.AnswerRow;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import jakarta.validation.constraints.*;
import jakarta.validation.Valid;

import java.util.Objects;
import com.fasterxml.jackson.annotation.JsonProperty;
import com.fasterxml.jackson.annotation.JsonCreator;
import com.fasterxml.jackson.annotation.JsonValue;
import com.fasterxml.jackson.annotation.JsonTypeName;



@JsonTypeName("AnswerReport")
@jakarta.annotation.Generated(value = "org.openapitools.codegen.languages.JavaJAXRSSpecServerCodegen", comments = "Generator version: 7.28.0")
public class AnswerReport   {
  private String id;
  private Integer recipients;
  private Long answered;
  private Map<String, Long> counts = new HashMap<>();
  private List<@Valid AnswerRow> answers = new ArrayList<>();
  private List<String> pending;

  public AnswerReport() {
  }

  @JsonCreator
  public AnswerReport(
    @JsonProperty(required = true, value = "id") String id,
    @JsonProperty(required = true, value = "recipients") Integer recipients,
    @JsonProperty(required = true, value = "answered") Long answered,
    @JsonProperty(required = true, value = "counts") Map<String, Long> counts,
    @JsonProperty(required = true, value = "answers") List<@Valid AnswerRow> answers,
    @JsonProperty(required = true, value = "pending") List<String> pending
  ) {
    this.id = id;
    this.recipients = recipients;
    this.answered = answered;
    this.counts = counts;
    this.answers = answers;
    this.pending = pending;
  }

  /**
   **/
  public AnswerReport id(String id) {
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
   * Number of recipients; null &#x3D; all practices.
   **/
  public AnswerReport recipients(Integer recipients) {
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
  public AnswerReport answered(Long answered) {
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
   * Answer count per option.
   **/
  public AnswerReport counts(Map<String, Long> counts) {
    this.counts = counts;
    return this;
  }

  
  @JsonProperty(required = true, value = "counts")
  @NotNull public Map<String, Long> getCounts() {
    return counts;
  }

  @JsonProperty(required = true, value = "counts")
  public void setCounts(Map<String, Long> counts) {
    this.counts = counts;
  }

  public AnswerReport putCountsItem(String key, Long countsItem) {
    if (this.counts == null) {
      this.counts = new HashMap<>();
    }

    this.counts.put(key, countsItem);
    return this;
  }

  public AnswerReport removeCountsItem(String key) {
    if (this.counts != null) {
      this.counts.remove(key);
    }

    return this;
  }
  /**
   * Newest first.
   **/
  public AnswerReport answers(List<@Valid AnswerRow> answers) {
    this.answers = answers;
    return this;
  }

  
  @JsonProperty(required = true, value = "answers")
  @NotNull public List<@Valid AnswerRow> getAnswers() {
    return answers;
  }

  @JsonProperty(required = true, value = "answers")
  public void setAnswers(List<@Valid AnswerRow> answers) {
    this.answers = answers;
  }

  public AnswerReport addAnswersItem(AnswerRow answersItem) {
    if (this.answers == null) {
      this.answers = new ArrayList<>();
    }

    this.answers.add(answersItem);
    return this;
  }

  public AnswerReport removeAnswersItem(AnswerRow answersItem) {
    if (answersItem != null && this.answers != null) {
      this.answers.remove(answersItem);
    }

    return this;
  }
  /**
   * Recipients that have not answered; null for messages sent to all. No answer never means closed.
   **/
  public AnswerReport pending(List<String> pending) {
    this.pending = pending;
    return this;
  }

  
  @JsonProperty(required = true, value = "pending")
  @NotNull public List<String> getPending() {
    return pending;
  }

  @JsonProperty(required = true, value = "pending")
  public void setPending(List<String> pending) {
    this.pending = pending;
  }

  public AnswerReport addPendingItem(String pendingItem) {
    if (this.pending == null) {
      this.pending = new ArrayList<>();
    }

    this.pending.add(pendingItem);
    return this;
  }

  public AnswerReport removePendingItem(String pendingItem) {
    if (pendingItem != null && this.pending != null) {
      this.pending.remove(pendingItem);
    }

    return this;
  }

  @Override
  public boolean equals(Object o) {
    if (this == o) {
      return true;
    }
    if (o == null || getClass() != o.getClass()) {
      return false;
    }
    AnswerReport answerReport = (AnswerReport) o;
    return Objects.equals(this.id, answerReport.id) &&
        Objects.equals(this.recipients, answerReport.recipients) &&
        Objects.equals(this.answered, answerReport.answered) &&
        Objects.equals(this.counts, answerReport.counts) &&
        Objects.equals(this.answers, answerReport.answers) &&
        Objects.equals(this.pending, answerReport.pending);
  }

  @Override
  public int hashCode() {
    return Objects.hash(id, recipients, answered, counts, answers, pending);
  }

  @Override
  public String toString() {
    StringBuilder sb = new StringBuilder();
    sb.append("class AnswerReport {\n");
    
    sb.append("    id: ").append(toIndentedString(id)).append("\n");
    sb.append("    recipients: ").append(toIndentedString(recipients)).append("\n");
    sb.append("    answered: ").append(toIndentedString(answered)).append("\n");
    sb.append("    counts: ").append(toIndentedString(counts)).append("\n");
    sb.append("    answers: ").append(toIndentedString(answers)).append("\n");
    sb.append("    pending: ").append(toIndentedString(pending)).append("\n");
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
