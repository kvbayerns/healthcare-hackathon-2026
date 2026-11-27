package de.kvb.insthealthcom.api.model;

import jakarta.validation.constraints.*;
import jakarta.validation.Valid;

import java.util.Objects;
import com.fasterxml.jackson.annotation.JsonProperty;
import com.fasterxml.jackson.annotation.JsonCreator;
import com.fasterxml.jackson.annotation.JsonValue;
import com.fasterxml.jackson.annotation.JsonTypeName;

/**
 * How the dashboard chose the recipients. Informational; &#x60;recipients&#x60; is authoritative.
 **/

@JsonTypeName("Target")
@jakarta.annotation.Generated(value = "org.openapitools.codegen.languages.JavaJAXRSSpecServerCodegen", comments = "Generator version: 7.28.0")
public class Target   {
  private Double lat;
  private Double lon;
  private Double radiusKm;
  private String label;

  public Target() {
  }

  @JsonCreator
  public Target(
    @JsonProperty(required = true, value = "lat") Double lat,
    @JsonProperty(required = true, value = "lon") Double lon,
    @JsonProperty(required = true, value = "radiusKm") Double radiusKm
  ) {
    this.lat = lat;
    this.lon = lon;
    this.radiusKm = radiusKm;
  }

  /**
   * minimum: -90
   * maximum: 90
   **/
  public Target lat(Double lat) {
    this.lat = lat;
    return this;
  }

  
  @JsonProperty(required = true, value = "lat")
  @NotNull  @DecimalMin("-90") @DecimalMax("90")public Double getLat() {
    return lat;
  }

  @JsonProperty(required = true, value = "lat")
  public void setLat(Double lat) {
    this.lat = lat;
  }

  /**
   * minimum: -180
   * maximum: 180
   **/
  public Target lon(Double lon) {
    this.lon = lon;
    return this;
  }

  
  @JsonProperty(required = true, value = "lon")
  @NotNull  @DecimalMin("-180") @DecimalMax("180")public Double getLon() {
    return lon;
  }

  @JsonProperty(required = true, value = "lon")
  public void setLon(Double lon) {
    this.lon = lon;
  }

  /**
   * minimum: 0
   * maximum: 500
   **/
  public Target radiusKm(Double radiusKm) {
    this.radiusKm = radiusKm;
    return this;
  }

  
  @JsonProperty(required = true, value = "radiusKm")
  @NotNull  @DecimalMin(value="0",inclusive=false) @DecimalMax("500")public Double getRadiusKm() {
    return radiusKm;
  }

  @JsonProperty(required = true, value = "radiusKm")
  public void setRadiusKm(Double radiusKm) {
    this.radiusKm = radiusKm;
  }

  /**
   **/
  public Target label(String label) {
    this.label = label;
    return this;
  }

  
  @JsonProperty("label")
   @Size(max=120)public String getLabel() {
    return label;
  }

  @JsonProperty("label")
  public void setLabel(String label) {
    this.label = label;
  }


  @Override
  public boolean equals(Object o) {
    if (this == o) {
      return true;
    }
    if (o == null || getClass() != o.getClass()) {
      return false;
    }
    Target target = (Target) o;
    return Objects.equals(this.lat, target.lat) &&
        Objects.equals(this.lon, target.lon) &&
        Objects.equals(this.radiusKm, target.radiusKm) &&
        Objects.equals(this.label, target.label);
  }

  @Override
  public int hashCode() {
    return Objects.hash(lat, lon, radiusKm, label);
  }

  @Override
  public String toString() {
    StringBuilder sb = new StringBuilder();
    sb.append("class Target {\n");
    
    sb.append("    lat: ").append(toIndentedString(lat)).append("\n");
    sb.append("    lon: ").append(toIndentedString(lon)).append("\n");
    sb.append("    radiusKm: ").append(toIndentedString(radiusKm)).append("\n");
    sb.append("    label: ").append(toIndentedString(label)).append("\n");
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
