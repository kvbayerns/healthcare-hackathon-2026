package de.kvb.insthealthcom.model;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

@Entity
@Table(name = "dashboard_doctor")
public class DashboardDoctor {
    @Id
    public Long id;
    @Column(name = "first_name")
    public String first;
    @Column(name = "last_name")
    public String last;
    public String email;
    public int specialty;
    @Column(name = "office_id")
    public long office;
    @Column(name = "register_id")
    public String register;
}
