package de.kvb.insthealthcom;

import io.quarkus.hibernate.orm.panache.PanacheEntityBase;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Index;
import jakarta.persistence.Table;

/** A practice location. The id is the same as on the dashboard map (seeded from the demo dataset, see PracticeSeeder). */
@Entity
@Table(name = "practice", indexes = {@Index(columnList = "region"), @Index(columnList = "specialty")})
public class PracticeEntity extends PanacheEntityBase {

    @Id
    public Long id;

    @Column(nullable = false, length = 200)
    public String name;

    @Column(nullable = false, length = 120)
    public String city;

    /** Landkreis or kreisfreie Stadt. */
    @Column(nullable = false, length = 120)
    public String district;

    /** Regierungsbezirk. */
    @Column(nullable = false, length = 40)
    public String region;

    public double lat;
    public double lon;

    @Column(nullable = false, length = 60)
    public String specialty;
}
