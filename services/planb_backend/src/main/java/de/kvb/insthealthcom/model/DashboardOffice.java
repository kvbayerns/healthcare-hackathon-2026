package de.kvb.insthealthcom.model;

import com.fasterxml.jackson.annotation.JsonIgnore;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

@Entity
@Table(name = "dashboard_office")
public class DashboardOffice {
    @Id
    public Long id;
    public int cell;
    public String name;
    @Column(name = "last_status")
    public String last;
    public int age;
    public double longitude;
    public double latitude;
    public int specialty;
    @Column(name = "city_index")
    public int cityIndex;
    @JsonIgnore
    @Column(name = "initial_last")
    public String initialLast;
    @JsonIgnore
    @Column(name = "initial_age")
    public int initialAge;
}
