package de.kvb.insthealthcom.api.model;

import jakarta.validation.constraints.*;
import jakarta.validation.Valid;

import java.util.Objects;
import com.fasterxml.jackson.annotation.JsonProperty;
import com.fasterxml.jackson.annotation.JsonCreator;
import com.fasterxml.jackson.annotation.JsonValue;
import com.fasterxml.jackson.annotation.JsonTypeName;



@JsonTypeName("CreateAccountRequest")
@jakarta.annotation.Generated(value = "org.openapitools.codegen.languages.JavaJAXRSSpecServerCodegen", comments = "Generator version: 7.28.0")
public class CreateAccountRequest   {
  private String username;
  private String practiceName;
  private String password;

  public CreateAccountRequest() {
  }

  @JsonCreator
  public CreateAccountRequest(
    @JsonProperty(required = true, value = "username") String username,
    @JsonProperty(required = true, value = "practiceName") String practiceName
  ) {
    this.username = username;
    this.practiceName = practiceName;
  }

  /**
   **/
  public CreateAccountRequest username(String username) {
    this.username = username;
    return this;
  }

  
  @JsonProperty(required = true, value = "username")
  @NotNull  @Pattern(regexp="^[a-z0-9._-]{3,40}$")public String getUsername() {
    return username;
  }

  @JsonProperty(required = true, value = "username")
  public void setUsername(String username) {
    this.username = username;
  }

  /**
   **/
  public CreateAccountRequest practiceName(String practiceName) {
    this.practiceName = practiceName;
    return this;
  }

  
  @JsonProperty(required = true, value = "practiceName")
  @NotNull  @Size(max=200)public String getPracticeName() {
    return practiceName;
  }

  @JsonProperty(required = true, value = "practiceName")
  public void setPracticeName(String practiceName) {
    this.practiceName = practiceName;
  }

  /**
   * Optional; a random one is generated if omitted. Minimum 10 characters by default, or 4 when the local-only short-password demo is enabled.
   **/
  public CreateAccountRequest password(String password) {
    this.password = password;
    return this;
  }

  
  @JsonProperty("password")
   @Size(min=4,max=200)public String getPassword() {
    return password;
  }

  @JsonProperty("password")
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
    CreateAccountRequest createAccountRequest = (CreateAccountRequest) o;
    return Objects.equals(this.username, createAccountRequest.username) &&
        Objects.equals(this.practiceName, createAccountRequest.practiceName) &&
        Objects.equals(this.password, createAccountRequest.password);
  }

  @Override
  public int hashCode() {
    return Objects.hash(username, practiceName, password);
  }

  @Override
  public String toString() {
    StringBuilder sb = new StringBuilder();
    sb.append("class CreateAccountRequest {\n");
    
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
