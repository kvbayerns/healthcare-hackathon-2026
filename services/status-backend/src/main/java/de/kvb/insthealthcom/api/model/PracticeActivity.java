package de.kvb.insthealthcom.api.model;

import jakarta.validation.constraints.*;
import jakarta.validation.Valid;

import java.util.Objects;
import com.fasterxml.jackson.annotation.JsonProperty;
import com.fasterxml.jackson.annotation.JsonCreator;
import com.fasterxml.jackson.annotation.JsonValue;
import com.fasterxml.jackson.annotation.JsonTypeName;



@JsonTypeName("PracticeActivity")
@jakarta.annotation.Generated(value = "org.openapitools.codegen.languages.JavaJAXRSSpecServerCodegen", comments = "Generator version: 7.28.0")
public class PracticeActivity   {
  private String username;
  private String practiceName;
  private Boolean online;
  private java.time.Instant lastSeenAt;
  private Long offlineSinceSeconds;
  private Boolean blocked;
  private Integer devices;
  private Integer openDisruptions;
  private Integer surveys;
  private Integer answered;
  private Integer unanswered;
  private Long oldestUnansweredSeconds;
  private Long avgResponseSeconds;
  private Long offlineSeconds24h;
  private String lastStatus;
  private java.time.Instant lastStatusAt;

  public PracticeActivity() {
  }

  @JsonCreator
  public PracticeActivity(
    @JsonProperty(required = true, value = "username") String username,
    @JsonProperty(required = true, value = "practiceName") String practiceName,
    @JsonProperty(required = true, value = "online") Boolean online,
    @JsonProperty(required = true, value = "blocked") Boolean blocked,
    @JsonProperty(required = true, value = "devices") Integer devices,
    @JsonProperty(required = true, value = "openDisruptions") Integer openDisruptions,
    @JsonProperty(required = true, value = "surveys") Integer surveys,
    @JsonProperty(required = true, value = "answered") Integer answered,
    @JsonProperty(required = true, value = "unanswered") Integer unanswered,
    @JsonProperty(required = true, value = "offlineSeconds24h") Long offlineSeconds24h
  ) {
    this.username = username;
    this.practiceName = practiceName;
    this.online = online;
    this.blocked = blocked;
    this.devices = devices;
    this.openDisruptions = openDisruptions;
    this.surveys = surveys;
    this.answered = answered;
    this.unanswered = unanswered;
    this.offlineSeconds24h = offlineSeconds24h;
  }

  /**
   **/
  public PracticeActivity username(String username) {
    this.username = username;
    return this;
  }

  
  @JsonProperty(required = true, value = "username")
  @NotNull public String getUsername() {
    return username;
  }

  @JsonProperty(required = true, value = "username")
  public void setUsername(String username) {
    this.username = username;
  }

  /**
   **/
  public PracticeActivity practiceName(String practiceName) {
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
   * An app of this practice checked in within the last 3 minutes
   **/
  public PracticeActivity online(Boolean online) {
    this.online = online;
    return this;
  }

  
  @JsonProperty(required = true, value = "online")
  @NotNull public Boolean getOnline() {
    return online;
  }

  @JsonProperty(required = true, value = "online")
  public void setOnline(Boolean online) {
    this.online = online;
  }

  /**
   * Null &#x3D; never signed in
   **/
  public PracticeActivity lastSeenAt(java.time.Instant lastSeenAt) {
    this.lastSeenAt = lastSeenAt;
    return this;
  }

  
  @JsonProperty("lastSeenAt")
  public java.time.Instant getLastSeenAt() {
    return lastSeenAt;
  }

  @JsonProperty("lastSeenAt")
  public void setLastSeenAt(java.time.Instant lastSeenAt) {
    this.lastSeenAt = lastSeenAt;
  }

  /**
   **/
  public PracticeActivity offlineSinceSeconds(Long offlineSinceSeconds) {
    this.offlineSinceSeconds = offlineSinceSeconds;
    return this;
  }

  
  @JsonProperty("offlineSinceSeconds")
  public Long getOfflineSinceSeconds() {
    return offlineSinceSeconds;
  }

  @JsonProperty("offlineSinceSeconds")
  public void setOfflineSinceSeconds(Long offlineSinceSeconds) {
    this.offlineSinceSeconds = offlineSinceSeconds;
  }

  /**
   **/
  public PracticeActivity blocked(Boolean blocked) {
    this.blocked = blocked;
    return this;
  }

  
  @JsonProperty(required = true, value = "blocked")
  @NotNull public Boolean getBlocked() {
    return blocked;
  }

  @JsonProperty(required = true, value = "blocked")
  public void setBlocked(Boolean blocked) {
    this.blocked = blocked;
  }

  /**
   **/
  public PracticeActivity devices(Integer devices) {
    this.devices = devices;
    return this;
  }

  
  @JsonProperty(required = true, value = "devices")
  @NotNull public Integer getDevices() {
    return devices;
  }

  @JsonProperty(required = true, value = "devices")
  public void setDevices(Integer devices) {
    this.devices = devices;
  }

  /**
   **/
  public PracticeActivity openDisruptions(Integer openDisruptions) {
    this.openDisruptions = openDisruptions;
    return this;
  }

  
  @JsonProperty(required = true, value = "openDisruptions")
  @NotNull public Integer getOpenDisruptions() {
    return openDisruptions;
  }

  @JsonProperty(required = true, value = "openDisruptions")
  public void setOpenDisruptions(Integer openDisruptions) {
    this.openDisruptions = openDisruptions;
  }

  /**
   * Surveys addressed to this practice
   **/
  public PracticeActivity surveys(Integer surveys) {
    this.surveys = surveys;
    return this;
  }

  
  @JsonProperty(required = true, value = "surveys")
  @NotNull public Integer getSurveys() {
    return surveys;
  }

  @JsonProperty(required = true, value = "surveys")
  public void setSurveys(Integer surveys) {
    this.surveys = surveys;
  }

  /**
   **/
  public PracticeActivity answered(Integer answered) {
    this.answered = answered;
    return this;
  }

  
  @JsonProperty(required = true, value = "answered")
  @NotNull public Integer getAnswered() {
    return answered;
  }

  @JsonProperty(required = true, value = "answered")
  public void setAnswered(Integer answered) {
    this.answered = answered;
  }

  /**
   **/
  public PracticeActivity unanswered(Integer unanswered) {
    this.unanswered = unanswered;
    return this;
  }

  
  @JsonProperty(required = true, value = "unanswered")
  @NotNull public Integer getUnanswered() {
    return unanswered;
  }

  @JsonProperty(required = true, value = "unanswered")
  public void setUnanswered(Integer unanswered) {
    this.unanswered = unanswered;
  }

  /**
   * Longest a survey has been waiting for this practice&#39;s reply
   **/
  public PracticeActivity oldestUnansweredSeconds(Long oldestUnansweredSeconds) {
    this.oldestUnansweredSeconds = oldestUnansweredSeconds;
    return this;
  }

  
  @JsonProperty("oldestUnansweredSeconds")
  public Long getOldestUnansweredSeconds() {
    return oldestUnansweredSeconds;
  }

  @JsonProperty("oldestUnansweredSeconds")
  public void setOldestUnansweredSeconds(Long oldestUnansweredSeconds) {
    this.oldestUnansweredSeconds = oldestUnansweredSeconds;
  }

  /**
   **/
  public PracticeActivity avgResponseSeconds(Long avgResponseSeconds) {
    this.avgResponseSeconds = avgResponseSeconds;
    return this;
  }

  
  @JsonProperty("avgResponseSeconds")
  public Long getAvgResponseSeconds() {
    return avgResponseSeconds;
  }

  @JsonProperty("avgResponseSeconds")
  public void setAvgResponseSeconds(Long avgResponseSeconds) {
    this.avgResponseSeconds = avgResponseSeconds;
  }

  /**
   * Time offline during the last 24 hours (only after the first sign-in)
   **/
  public PracticeActivity offlineSeconds24h(Long offlineSeconds24h) {
    this.offlineSeconds24h = offlineSeconds24h;
    return this;
  }

  
  @JsonProperty(required = true, value = "offlineSeconds24h")
  @NotNull public Long getOfflineSeconds24h() {
    return offlineSeconds24h;
  }

  @JsonProperty(required = true, value = "offlineSeconds24h")
  public void setOfflineSeconds24h(Long offlineSeconds24h) {
    this.offlineSeconds24h = offlineSeconds24h;
  }

  /**
   **/
  public PracticeActivity lastStatus(String lastStatus) {
    this.lastStatus = lastStatus;
    return this;
  }

  
  @JsonProperty("lastStatus")
  public String getLastStatus() {
    return lastStatus;
  }

  @JsonProperty("lastStatus")
  public void setLastStatus(String lastStatus) {
    this.lastStatus = lastStatus;
  }

  /**
   **/
  public PracticeActivity lastStatusAt(java.time.Instant lastStatusAt) {
    this.lastStatusAt = lastStatusAt;
    return this;
  }

  
  @JsonProperty("lastStatusAt")
  public java.time.Instant getLastStatusAt() {
    return lastStatusAt;
  }

  @JsonProperty("lastStatusAt")
  public void setLastStatusAt(java.time.Instant lastStatusAt) {
    this.lastStatusAt = lastStatusAt;
  }


  @Override
  public boolean equals(Object o) {
    if (this == o) {
      return true;
    }
    if (o == null || getClass() != o.getClass()) {
      return false;
    }
    PracticeActivity practiceActivity = (PracticeActivity) o;
    return Objects.equals(this.username, practiceActivity.username) &&
        Objects.equals(this.practiceName, practiceActivity.practiceName) &&
        Objects.equals(this.online, practiceActivity.online) &&
        Objects.equals(this.lastSeenAt, practiceActivity.lastSeenAt) &&
        Objects.equals(this.offlineSinceSeconds, practiceActivity.offlineSinceSeconds) &&
        Objects.equals(this.blocked, practiceActivity.blocked) &&
        Objects.equals(this.devices, practiceActivity.devices) &&
        Objects.equals(this.openDisruptions, practiceActivity.openDisruptions) &&
        Objects.equals(this.surveys, practiceActivity.surveys) &&
        Objects.equals(this.answered, practiceActivity.answered) &&
        Objects.equals(this.unanswered, practiceActivity.unanswered) &&
        Objects.equals(this.oldestUnansweredSeconds, practiceActivity.oldestUnansweredSeconds) &&
        Objects.equals(this.avgResponseSeconds, practiceActivity.avgResponseSeconds) &&
        Objects.equals(this.offlineSeconds24h, practiceActivity.offlineSeconds24h) &&
        Objects.equals(this.lastStatus, practiceActivity.lastStatus) &&
        Objects.equals(this.lastStatusAt, practiceActivity.lastStatusAt);
  }

  @Override
  public int hashCode() {
    return Objects.hash(username, practiceName, online, lastSeenAt, offlineSinceSeconds, blocked, devices, openDisruptions, surveys, answered, unanswered, oldestUnansweredSeconds, avgResponseSeconds, offlineSeconds24h, lastStatus, lastStatusAt);
  }

  @Override
  public String toString() {
    StringBuilder sb = new StringBuilder();
    sb.append("class PracticeActivity {\n");
    
    sb.append("    username: ").append(toIndentedString(username)).append("\n");
    sb.append("    practiceName: ").append(toIndentedString(practiceName)).append("\n");
    sb.append("    online: ").append(toIndentedString(online)).append("\n");
    sb.append("    lastSeenAt: ").append(toIndentedString(lastSeenAt)).append("\n");
    sb.append("    offlineSinceSeconds: ").append(toIndentedString(offlineSinceSeconds)).append("\n");
    sb.append("    blocked: ").append(toIndentedString(blocked)).append("\n");
    sb.append("    devices: ").append(toIndentedString(devices)).append("\n");
    sb.append("    openDisruptions: ").append(toIndentedString(openDisruptions)).append("\n");
    sb.append("    surveys: ").append(toIndentedString(surveys)).append("\n");
    sb.append("    answered: ").append(toIndentedString(answered)).append("\n");
    sb.append("    unanswered: ").append(toIndentedString(unanswered)).append("\n");
    sb.append("    oldestUnansweredSeconds: ").append(toIndentedString(oldestUnansweredSeconds)).append("\n");
    sb.append("    avgResponseSeconds: ").append(toIndentedString(avgResponseSeconds)).append("\n");
    sb.append("    offlineSeconds24h: ").append(toIndentedString(offlineSeconds24h)).append("\n");
    sb.append("    lastStatus: ").append(toIndentedString(lastStatus)).append("\n");
    sb.append("    lastStatusAt: ").append(toIndentedString(lastStatusAt)).append("\n");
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
