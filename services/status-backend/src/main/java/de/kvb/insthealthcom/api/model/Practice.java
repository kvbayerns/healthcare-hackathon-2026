package de.kvb.insthealthcom.api.model;

import jakarta.validation.constraints.*;
import jakarta.validation.Valid;

import java.util.Objects;
import com.fasterxml.jackson.annotation.JsonProperty;
import com.fasterxml.jackson.annotation.JsonCreator;
import com.fasterxml.jackson.annotation.JsonValue;
import com.fasterxml.jackson.annotation.JsonTypeName;



@JsonTypeName("Practice")
@jakarta.annotation.Generated(value = "org.openapitools.codegen.languages.JavaJAXRSSpecServerCodegen", comments = "Generator version: 7.28.0")
public class Practice   {
  private Long id;
  private String name;
  private String city;
  private String district;
  private String region;
  private Double lat;
  private Double lon;
  private String specialty;
  private Integer doctorCount;

  public Practice() {
  }

  @JsonCreator
  public Practice(
    @JsonProperty(required = true, value = "id") Long id,
    @JsonProperty(required = true, value = "name") String name,
    @JsonProperty(required = true, value = "city") String city,
    @JsonProperty(required = true, value = "district") String district,
    @JsonProperty(required = true, value = "region") String region,
    @JsonProperty(required = true, value = "lat") Double lat,
    @JsonProperty(required = true, value = "lon") Double lon,
    @JsonProperty(required = true, value = "specialty") String specialty
  ) {
    this.id = id;
    this.name = name;
    this.city = city;
    this.district = district;
    this.region = region;
    this.lat = lat;
    this.lon = lon;
    this.specialty = specialty;
  }

  /**
   * Same id as on the dashboard map
   **/
  public Practice id(Long id) {
    this.id = id;
    return this;
  }

  
  @JsonProperty(required = true, value = "id")
  @NotNull public Long getId() {
    return id;
  }

  @JsonProperty(required = true, value = "id")
  public void setId(Long id) {
    this.id = id;
  }

  /**
   **/
  public Practice name(String name) {
    this.name = name;
    return this;
  }

  
  @JsonProperty(required = true, value = "name")
  @NotNull public String getName() {
    return name;
  }

  @JsonProperty(required = true, value = "name")
  public void setName(String name) {
    this.name = name;
  }

  /**
   **/
  public Practice city(String city) {
    this.city = city;
    return this;
  }

  
  @JsonProperty(required = true, value = "city")
  @NotNull public String getCity() {
    return city;
  }

  @JsonProperty(required = true, value = "city")
  public void setCity(String city) {
    this.city = city;
  }

  /**
   * Landkreis or kreisfreie Stadt
   **/
  public Practice district(String district) {
    this.district = district;
    return this;
  }

  
  @JsonProperty(required = true, value = "district")
  @NotNull public String getDistrict() {
    return district;
  }

  @JsonProperty(required = true, value = "district")
  public void setDistrict(String district) {
    this.district = district;
  }

  /**
   * Regierungsbezirk
   **/
  public Practice region(String region) {
    this.region = region;
    return this;
  }

  
  @JsonProperty(required = true, value = "region")
  @NotNull public String getRegion() {
    return region;
  }

  @JsonProperty(required = true, value = "region")
  public void setRegion(String region) {
    this.region = region;
  }

  /**
   **/
  public Practice lat(Double lat) {
    this.lat = lat;
    return this;
  }

  
  @JsonProperty(required = true, value = "lat")
  @NotNull public Double getLat() {
    return lat;
  }

  @JsonProperty(required = true, value = "lat")
  public void setLat(Double lat) {
    this.lat = lat;
  }

  /**
   **/
  public Practice lon(Double lon) {
    this.lon = lon;
    return this;
  }

  
  @JsonProperty(required = true, value = "lon")
  @NotNull public Double getLon() {
    return lon;
  }

  @JsonProperty(required = true, value = "lon")
  public void setLon(Double lon) {
    this.lon = lon;
  }

  /**
   **/
  public Practice specialty(String specialty) {
    this.specialty = specialty;
    return this;
  }

  
  @JsonProperty(required = true, value = "specialty")
  @NotNull public String getSpecialty() {
    return specialty;
  }

  @JsonProperty(required = true, value = "specialty")
  public void setSpecialty(String specialty) {
    this.specialty = specialty;
  }

  /**
   **/
  public Practice doctorCount(Integer doctorCount) {
    this.doctorCount = doctorCount;
    return this;
  }

  
  @JsonProperty("doctorCount")
  public Integer getDoctorCount() {
    return doctorCount;
  }

  @JsonProperty("doctorCount")
  public void setDoctorCount(Integer doctorCount) {
    this.doctorCount = doctorCount;
  }


  @Override
  public boolean equals(Object o) {
    if (this == o) {
      return true;
    }
    if (o == null || getClass() != o.getClass()) {
      return false;
    }
    Practice practice = (Practice) o;
    return Objects.equals(this.id, practice.id) &&
        Objects.equals(this.name, practice.name) &&
        Objects.equals(this.city, practice.city) &&
        Objects.equals(this.district, practice.district) &&
        Objects.equals(this.region, practice.region) &&
        Objects.equals(this.lat, practice.lat) &&
        Objects.equals(this.lon, practice.lon) &&
        Objects.equals(this.specialty, practice.specialty) &&
        Objects.equals(this.doctorCount, practice.doctorCount);
  }

  @Override
  public int hashCode() {
    return Objects.hash(id, name, city, district, region, lat, lon, specialty, doctorCount);
  }

  @Override
  public String toString() {
    StringBuilder sb = new StringBuilder();
    sb.append("class Practice {\n");
    
    sb.append("    id: ").append(toIndentedString(id)).append("\n");
    sb.append("    name: ").append(toIndentedString(name)).append("\n");
    sb.append("    city: ").append(toIndentedString(city)).append("\n");
    sb.append("    district: ").append(toIndentedString(district)).append("\n");
    sb.append("    region: ").append(toIndentedString(region)).append("\n");
    sb.append("    lat: ").append(toIndentedString(lat)).append("\n");
    sb.append("    lon: ").append(toIndentedString(lon)).append("\n");
    sb.append("    specialty: ").append(toIndentedString(specialty)).append("\n");
    sb.append("    doctorCount: ").append(toIndentedString(doctorCount)).append("\n");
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
