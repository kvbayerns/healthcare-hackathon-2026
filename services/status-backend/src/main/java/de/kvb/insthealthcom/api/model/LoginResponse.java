package de.kvb.insthealthcom.api.model;

import de.kvb.insthealthcom.api.model.AuthUser;
import jakarta.validation.constraints.*;
import jakarta.validation.Valid;

import java.util.Objects;
import com.fasterxml.jackson.annotation.JsonProperty;
import com.fasterxml.jackson.annotation.JsonCreator;
import com.fasterxml.jackson.annotation.JsonValue;
import com.fasterxml.jackson.annotation.JsonTypeName;



@JsonTypeName("LoginResponse")
@jakarta.annotation.Generated(value = "org.openapitools.codegen.languages.JavaJAXRSSpecServerCodegen", comments = "Generator version: 7.28.0")
public class LoginResponse   {
  private String accessToken;
  private AuthUser user;

  public LoginResponse() {
  }

  @JsonCreator
  public LoginResponse(
    @JsonProperty(required = true, value = "accessToken") String accessToken,
    @JsonProperty(required = true, value = "user") AuthUser user
  ) {
    this.accessToken = accessToken;
    this.user = user;
  }

  /**
   **/
  public LoginResponse accessToken(String accessToken) {
    this.accessToken = accessToken;
    return this;
  }

  
  @JsonProperty(required = true, value = "accessToken")
  @NotNull public String getAccessToken() {
    return accessToken;
  }

  @JsonProperty(required = true, value = "accessToken")
  public void setAccessToken(String accessToken) {
    this.accessToken = accessToken;
  }

  /**
   **/
  public LoginResponse user(AuthUser user) {
    this.user = user;
    return this;
  }

  
  @JsonProperty(required = true, value = "user")
  @NotNull @Valid public AuthUser getUser() {
    return user;
  }

  @JsonProperty(required = true, value = "user")
  public void setUser(AuthUser user) {
    this.user = user;
  }


  @Override
  public boolean equals(Object o) {
    if (this == o) {
      return true;
    }
    if (o == null || getClass() != o.getClass()) {
      return false;
    }
    LoginResponse loginResponse = (LoginResponse) o;
    return Objects.equals(this.accessToken, loginResponse.accessToken) &&
        Objects.equals(this.user, loginResponse.user);
  }

  @Override
  public int hashCode() {
    return Objects.hash(accessToken, user);
  }

  @Override
  public String toString() {
    StringBuilder sb = new StringBuilder();
    sb.append("class LoginResponse {\n");
    
    sb.append("    accessToken: ").append(toIndentedString(accessToken)).append("\n");
    sb.append("    user: ").append(toIndentedString(user)).append("\n");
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
