package de.kvb.insthealthcom.api.model;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import jakarta.validation.constraints.*;
import jakarta.validation.Valid;

import java.util.Objects;
import com.fasterxml.jackson.annotation.JsonProperty;
import com.fasterxml.jackson.annotation.JsonCreator;
import com.fasterxml.jackson.annotation.JsonValue;
import com.fasterxml.jackson.annotation.JsonTypeName;



@JsonTypeName("AuthUser")
@jakarta.annotation.Generated(value = "org.openapitools.codegen.languages.JavaJAXRSSpecServerCodegen", comments = "Generator version: 7.28.0")
public class AuthUser   {
  private String id;
  private String displayName;
  private List<String> roles = new ArrayList<>();

  public AuthUser() {
  }

  @JsonCreator
  public AuthUser(
    @JsonProperty(required = true, value = "id") String id,
    @JsonProperty(required = true, value = "displayName") String displayName,
    @JsonProperty(required = true, value = "roles") List<String> roles
  ) {
    this.id = id;
    this.displayName = displayName;
    this.roles = roles;
  }

  /**
   * Username
   **/
  public AuthUser id(String id) {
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
   * Practice name, used for X-Practice-Name and as message recipient
   **/
  public AuthUser displayName(String displayName) {
    this.displayName = displayName;
    return this;
  }

  
  @JsonProperty(required = true, value = "displayName")
  @NotNull public String getDisplayName() {
    return displayName;
  }

  @JsonProperty(required = true, value = "displayName")
  public void setDisplayName(String displayName) {
    this.displayName = displayName;
  }

  /**
   **/
  public AuthUser roles(List<String> roles) {
    this.roles = roles;
    return this;
  }

  
  @JsonProperty(required = true, value = "roles")
  @NotNull public List<String> getRoles() {
    return roles;
  }

  @JsonProperty(required = true, value = "roles")
  public void setRoles(List<String> roles) {
    this.roles = roles;
  }

  public AuthUser addRolesItem(String rolesItem) {
    if (this.roles == null) {
      this.roles = new ArrayList<>();
    }

    this.roles.add(rolesItem);
    return this;
  }

  public AuthUser removeRolesItem(String rolesItem) {
    if (rolesItem != null && this.roles != null) {
      this.roles.remove(rolesItem);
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
    AuthUser authUser = (AuthUser) o;
    return Objects.equals(this.id, authUser.id) &&
        Objects.equals(this.displayName, authUser.displayName) &&
        Objects.equals(this.roles, authUser.roles);
  }

  @Override
  public int hashCode() {
    return Objects.hash(id, displayName, roles);
  }

  @Override
  public String toString() {
    StringBuilder sb = new StringBuilder();
    sb.append("class AuthUser {\n");
    
    sb.append("    id: ").append(toIndentedString(id)).append("\n");
    sb.append("    displayName: ").append(toIndentedString(displayName)).append("\n");
    sb.append("    roles: ").append(toIndentedString(roles)).append("\n");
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
