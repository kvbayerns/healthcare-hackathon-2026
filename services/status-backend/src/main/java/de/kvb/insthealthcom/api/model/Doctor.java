package de.kvb.insthealthcom.api.model;

import jakarta.validation.constraints.*;
import jakarta.validation.Valid;

import java.util.Objects;
import com.fasterxml.jackson.annotation.JsonProperty;
import com.fasterxml.jackson.annotation.JsonCreator;
import com.fasterxml.jackson.annotation.JsonValue;
import com.fasterxml.jackson.annotation.JsonTypeName;



@JsonTypeName("Doctor")
@jakarta.annotation.Generated(value = "org.openapitools.codegen.languages.JavaJAXRSSpecServerCodegen", comments = "Generator version: 7.28.0")
public class Doctor   {
  private Long id;
  private String register;
  private String firstName;
  private String lastName;
  private String specialty;
  private Long practiceId;
  private String practiceName;

  public Doctor() {
  }

  @JsonCreator
  public Doctor(
    @JsonProperty(required = true, value = "id") Long id,
    @JsonProperty(required = true, value = "register") String register,
    @JsonProperty(required = true, value = "firstName") String firstName,
    @JsonProperty(required = true, value = "lastName") String lastName,
    @JsonProperty(required = true, value = "specialty") String specialty,
    @JsonProperty(required = true, value = "practiceId") Long practiceId,
    @JsonProperty(required = true, value = "practiceName") String practiceName
  ) {
    this.id = id;
    this.register = register;
    this.firstName = firstName;
    this.lastName = lastName;
    this.specialty = specialty;
    this.practiceId = practiceId;
    this.practiceName = practiceName;
  }

  /**
   **/
  public Doctor id(Long id) {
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
   * Register number (fictional, DEMO-…)
   **/
  public Doctor register(String register) {
    this.register = register;
    return this;
  }

  
  @JsonProperty(required = true, value = "register")
  @NotNull public String getRegister() {
    return register;
  }

  @JsonProperty(required = true, value = "register")
  public void setRegister(String register) {
    this.register = register;
  }

  /**
   **/
  public Doctor firstName(String firstName) {
    this.firstName = firstName;
    return this;
  }

  
  @JsonProperty(required = true, value = "firstName")
  @NotNull public String getFirstName() {
    return firstName;
  }

  @JsonProperty(required = true, value = "firstName")
  public void setFirstName(String firstName) {
    this.firstName = firstName;
  }

  /**
   **/
  public Doctor lastName(String lastName) {
    this.lastName = lastName;
    return this;
  }

  
  @JsonProperty(required = true, value = "lastName")
  @NotNull public String getLastName() {
    return lastName;
  }

  @JsonProperty(required = true, value = "lastName")
  public void setLastName(String lastName) {
    this.lastName = lastName;
  }

  /**
   **/
  public Doctor specialty(String specialty) {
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
  public Doctor practiceId(Long practiceId) {
    this.practiceId = practiceId;
    return this;
  }

  
  @JsonProperty(required = true, value = "practiceId")
  @NotNull public Long getPracticeId() {
    return practiceId;
  }

  @JsonProperty(required = true, value = "practiceId")
  public void setPracticeId(Long practiceId) {
    this.practiceId = practiceId;
  }

  /**
   **/
  public Doctor practiceName(String practiceName) {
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


  @Override
  public boolean equals(Object o) {
    if (this == o) {
      return true;
    }
    if (o == null || getClass() != o.getClass()) {
      return false;
    }
    Doctor doctor = (Doctor) o;
    return Objects.equals(this.id, doctor.id) &&
        Objects.equals(this.register, doctor.register) &&
        Objects.equals(this.firstName, doctor.firstName) &&
        Objects.equals(this.lastName, doctor.lastName) &&
        Objects.equals(this.specialty, doctor.specialty) &&
        Objects.equals(this.practiceId, doctor.practiceId) &&
        Objects.equals(this.practiceName, doctor.practiceName);
  }

  @Override
  public int hashCode() {
    return Objects.hash(id, register, firstName, lastName, specialty, practiceId, practiceName);
  }

  @Override
  public String toString() {
    StringBuilder sb = new StringBuilder();
    sb.append("class Doctor {\n");
    
    sb.append("    id: ").append(toIndentedString(id)).append("\n");
    sb.append("    register: ").append(toIndentedString(register)).append("\n");
    sb.append("    firstName: ").append(toIndentedString(firstName)).append("\n");
    sb.append("    lastName: ").append(toIndentedString(lastName)).append("\n");
    sb.append("    specialty: ").append(toIndentedString(specialty)).append("\n");
    sb.append("    practiceId: ").append(toIndentedString(practiceId)).append("\n");
    sb.append("    practiceName: ").append(toIndentedString(practiceName)).append("\n");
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
