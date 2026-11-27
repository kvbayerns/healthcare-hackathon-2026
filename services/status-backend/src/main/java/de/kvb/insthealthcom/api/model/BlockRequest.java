package de.kvb.insthealthcom.api.model;

import jakarta.validation.constraints.*;
import jakarta.validation.Valid;

import java.util.Objects;
import com.fasterxml.jackson.annotation.JsonProperty;
import com.fasterxml.jackson.annotation.JsonCreator;
import com.fasterxml.jackson.annotation.JsonValue;
import com.fasterxml.jackson.annotation.JsonTypeName;



@JsonTypeName("BlockRequest")
@jakarta.annotation.Generated(value = "org.openapitools.codegen.languages.JavaJAXRSSpecServerCodegen", comments = "Generator version: 7.28.0")
public class BlockRequest   {
  private Boolean blocked;

  public BlockRequest() {
  }

  @JsonCreator
  public BlockRequest(
    @JsonProperty(required = true, value = "blocked") Boolean blocked
  ) {
    this.blocked = blocked;
  }

  /**
   **/
  public BlockRequest blocked(Boolean blocked) {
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


  @Override
  public boolean equals(Object o) {
    if (this == o) {
      return true;
    }
    if (o == null || getClass() != o.getClass()) {
      return false;
    }
    BlockRequest blockRequest = (BlockRequest) o;
    return Objects.equals(this.blocked, blockRequest.blocked);
  }

  @Override
  public int hashCode() {
    return Objects.hash(blocked);
  }

  @Override
  public String toString() {
    StringBuilder sb = new StringBuilder();
    sb.append("class BlockRequest {\n");
    
    sb.append("    blocked: ").append(toIndentedString(blocked)).append("\n");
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
