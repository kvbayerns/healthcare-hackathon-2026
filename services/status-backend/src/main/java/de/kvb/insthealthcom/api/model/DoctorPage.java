package de.kvb.insthealthcom.api.model;

import de.kvb.insthealthcom.api.model.Doctor;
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



@JsonTypeName("DoctorPage")
@jakarta.annotation.Generated(value = "org.openapitools.codegen.languages.JavaJAXRSSpecServerCodegen", comments = "Generator version: 7.28.0")
public class DoctorPage   {
  private Long total;
  private Integer page;
  private Integer size;
  private List<@Valid Doctor> items = new ArrayList<>();

  public DoctorPage() {
  }

  @JsonCreator
  public DoctorPage(
    @JsonProperty(required = true, value = "total") Long total,
    @JsonProperty(required = true, value = "page") Integer page,
    @JsonProperty(required = true, value = "size") Integer size,
    @JsonProperty(required = true, value = "items") List<@Valid Doctor> items
  ) {
    this.total = total;
    this.page = page;
    this.size = size;
    this.items = items;
  }

  /**
   **/
  public DoctorPage total(Long total) {
    this.total = total;
    return this;
  }

  
  @JsonProperty(required = true, value = "total")
  @NotNull public Long getTotal() {
    return total;
  }

  @JsonProperty(required = true, value = "total")
  public void setTotal(Long total) {
    this.total = total;
  }

  /**
   **/
  public DoctorPage page(Integer page) {
    this.page = page;
    return this;
  }

  
  @JsonProperty(required = true, value = "page")
  @NotNull public Integer getPage() {
    return page;
  }

  @JsonProperty(required = true, value = "page")
  public void setPage(Integer page) {
    this.page = page;
  }

  /**
   **/
  public DoctorPage size(Integer size) {
    this.size = size;
    return this;
  }

  
  @JsonProperty(required = true, value = "size")
  @NotNull public Integer getSize() {
    return size;
  }

  @JsonProperty(required = true, value = "size")
  public void setSize(Integer size) {
    this.size = size;
  }

  /**
   **/
  public DoctorPage items(List<@Valid Doctor> items) {
    this.items = items;
    return this;
  }

  
  @JsonProperty(required = true, value = "items")
  @NotNull public List<@Valid Doctor> getItems() {
    return items;
  }

  @JsonProperty(required = true, value = "items")
  public void setItems(List<@Valid Doctor> items) {
    this.items = items;
  }

  public DoctorPage addItemsItem(Doctor itemsItem) {
    if (this.items == null) {
      this.items = new ArrayList<>();
    }

    this.items.add(itemsItem);
    return this;
  }

  public DoctorPage removeItemsItem(Doctor itemsItem) {
    if (itemsItem != null && this.items != null) {
      this.items.remove(itemsItem);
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
    DoctorPage doctorPage = (DoctorPage) o;
    return Objects.equals(this.total, doctorPage.total) &&
        Objects.equals(this.page, doctorPage.page) &&
        Objects.equals(this.size, doctorPage.size) &&
        Objects.equals(this.items, doctorPage.items);
  }

  @Override
  public int hashCode() {
    return Objects.hash(total, page, size, items);
  }

  @Override
  public String toString() {
    StringBuilder sb = new StringBuilder();
    sb.append("class DoctorPage {\n");
    
    sb.append("    total: ").append(toIndentedString(total)).append("\n");
    sb.append("    page: ").append(toIndentedString(page)).append("\n");
    sb.append("    size: ").append(toIndentedString(size)).append("\n");
    sb.append("    items: ").append(toIndentedString(items)).append("\n");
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
