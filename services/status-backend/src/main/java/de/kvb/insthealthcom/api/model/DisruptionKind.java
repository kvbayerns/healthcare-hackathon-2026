package de.kvb.insthealthcom.api.model;

import jakarta.validation.constraints.*;
import jakarta.validation.Valid;

import com.fasterxml.jackson.annotation.JsonCreator;
import com.fasterxml.jackson.annotation.JsonValue;

/**
 * Same keys as the dashboard incident types and the app
 */
@jakarta.annotation.Generated(value = "org.openapitools.codegen.languages.JavaJAXRSSpecServerCodegen", comments = "Generator version: 7.28.0")
public enum DisruptionKind {
  
  FLOOD("flood"),
  
  POWER("power"),
  
  STORM("storm"),
  
  FIRE("fire"),
  
  EPIDEMIC("epidemic"),
  
  COMMS("comms"),
  
  CHEMICAL("chemical"),
  
  DEFENCE("defence"),
  
  OTHER("other");

  private String value;

  DisruptionKind(String value) {
    this.value = value;
  }

    /**
     * Convert a String into String, as specified in the
     * <a href="https://download.oracle.com/otndocs/jcp/jaxrs-2_0-fr-eval-spec/index.html">See JAX RS 2.0 Specification, section 3.2, p. 12</a>
     */
    public static DisruptionKind fromString(String s) {
      for (DisruptionKind b : DisruptionKind.values()) {
        // using Objects.toString() to be safe if value type non-object type
        // because types like 'int' etc. will be auto-boxed
        if (java.util.Objects.toString(b.value).equals(s)) {
          return b;
        }
      }
      throw new IllegalArgumentException("Unexpected string value '" + s + "'");
    }

  @Override
  @JsonValue
  public String toString() {
    return String.valueOf(value);
  }

  @JsonCreator
  public static DisruptionKind fromValue(String value) {
    for (DisruptionKind b : DisruptionKind.values()) {
      if (b.value.equals(value)) {
        return b;
      }
    }
    throw new IllegalArgumentException("Unexpected value '" + value + "'");
  }
}


