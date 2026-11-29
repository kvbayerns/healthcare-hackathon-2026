package de.kvb.insthealthcom.model;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

@Entity
@Table(name = "dashboard_metadata")
public class DashboardMetadata {
    @Id
    public Long id;

    @Column(nullable = false, columnDefinition = "text")
    public String data;
}
