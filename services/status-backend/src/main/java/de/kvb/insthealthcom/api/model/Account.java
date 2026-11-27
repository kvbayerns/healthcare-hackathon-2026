package de.kvb.insthealthcom.api.model;

import jakarta.validation.constraints.*;
import jakarta.validation.Valid;

import java.util.Objects;
import com.fasterxml.jackson.annotation.JsonProperty;
import com.fasterxml.jackson.annotation.JsonCreator;
import com.fasterxml.jackson.annotation.JsonValue;
import com.fasterxml.jackson.annotation.JsonTypeName;



@JsonTypeName("Account")
@jakarta.annotation.Generated(value = "org.openapitools.codegen.languages.JavaJAXRSSpecServerCodegen", comments = "Generator version: 7.28.0")
public class Account   {
  private String username;
  private String practiceName;
  private Boolean blocked;
  private Integer devices;
  private java.time.Instant createdAt;

  public Account() {
  }

  @JsonCreator
  public Account(
    @JsonProperty(required = true, value = "username") String username,
    @JsonProperty(required = true, value = "practiceName") String practiceName,
    @JsonProperty(required = true, value = "blocked") Boolean blocked,
    @JsonProperty(required = true, value = "devices") Integer devices,
    @JsonProperty(required = true, value = "createdAt") java.time.Instant createdAt
  ) {
    this.username = username;
    this.practiceName = practiceName;
    this.blocked = blocked;
    this.devices = devices;
    this.createdAt = createdAt;
  }

  /**
   **/
  public Account username(String username) {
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
  public Account practiceName(String practiceName) {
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
  public Account blocked(Boolean blocked) {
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
   * Signed-in devices (active tokens)
   **/
  public Account devices(Integer devices) {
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
  public Account createdAt(java.time.Instant createdAt) {
    this.createdAt = createdAt;
    return this;
  }

  
  @JsonProperty(required = true, value = "createdAt")
  @NotNull public java.time.Instant getCreatedAt() {
    return createdAt;
  }

  @JsonProperty(required = true, value = "createdAt")
  public void setCreatedAt(java.time.Instant createdAt) {
    this.createdAt = createdAt;
  }


  @Override
  public boolean equals(Object o) {
    if (this == o) {
      return true;
    }
    if (o == null || getClass() != o.getClass()) {
      return false;
    }
    Account account = (Account) o;
    return Objects.equals(this.username, account.username) &&
        Objects.equals(this.practiceName, account.practiceName) &&
        Objects.equals(this.blocked, account.blocked) &&
        Objects.equals(this.devices, account.devices) &&
        Objects.equals(this.createdAt, account.createdAt);
  }

  @Override
  public int hashCode() {
    return Objects.hash(username, practiceName, blocked, devices, createdAt);
  }

  @Override
  public String toString() {
    StringBuilder sb = new StringBuilder();
    sb.append("class Account {\n");
    
    sb.append("    username: ").append(toIndentedString(username)).append("\n");
    sb.append("    practiceName: ").append(toIndentedString(practiceName)).append("\n");
    sb.append("    blocked: ").append(toIndentedString(blocked)).append("\n");
    sb.append("    devices: ").append(toIndentedString(devices)).append("\n");
    sb.append("    createdAt: ").append(toIndentedString(createdAt)).append("\n");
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
