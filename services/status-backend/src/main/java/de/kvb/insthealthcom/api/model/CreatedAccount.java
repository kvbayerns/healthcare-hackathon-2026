package de.kvb.insthealthcom.api.model;

import jakarta.validation.constraints.*;
import jakarta.validation.Valid;

import java.util.Objects;
import com.fasterxml.jackson.annotation.JsonProperty;
import com.fasterxml.jackson.annotation.JsonCreator;
import com.fasterxml.jackson.annotation.JsonValue;
import com.fasterxml.jackson.annotation.JsonTypeName;



@JsonTypeName("CreatedAccount")
@jakarta.annotation.Generated(value = "org.openapitools.codegen.languages.JavaJAXRSSpecServerCodegen", comments = "Generator version: 7.28.0")
public class CreatedAccount   {
  private String username;
  private String practiceName;
  private String password;

  public CreatedAccount() {
  }

  @JsonCreator
  public CreatedAccount(
    @JsonProperty(required = true, value = "username") String username,
    @JsonProperty(required = true, value = "practiceName") String practiceName,
    @JsonProperty(required = true, value = "password") String password
  ) {
    this.username = username;
    this.practiceName = practiceName;
    this.password = password;
  }

  /**
   **/
  public CreatedAccount username(String username) {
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
  public CreatedAccount practiceName(String practiceName) {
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
  public CreatedAccount password(String password) {
    this.password = password;
    return this;
  }

  
  @JsonProperty(required = true, value = "password")
  @NotNull public String getPassword() {
    return password;
  }

  @JsonProperty(required = true, value = "password")
  public void setPassword(String password) {
    this.password = password;
  }


  @Override
  public boolean equals(Object o) {
    if (this == o) {
      return true;
    }
    if (o == null || getClass() != o.getClass()) {
      return false;
    }
    CreatedAccount createdAccount = (CreatedAccount) o;
    return Objects.equals(this.username, createdAccount.username) &&
        Objects.equals(this.practiceName, createdAccount.practiceName) &&
        Objects.equals(this.password, createdAccount.password);
  }

  @Override
  public int hashCode() {
    return Objects.hash(username, practiceName, password);
  }

  @Override
  public String toString() {
    StringBuilder sb = new StringBuilder();
    sb.append("class CreatedAccount {\n");
    
    sb.append("    username: ").append(toIndentedString(username)).append("\n");
    sb.append("    practiceName: ").append(toIndentedString(practiceName)).append("\n");
    sb.append("    password: ").append(toIndentedString(password)).append("\n");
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
