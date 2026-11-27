package de.kvb.insthealthcom;

import io.quarkus.hibernate.orm.panache.PanacheEntityBase;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Index;
import jakarta.persistence.Table;

/** A doctor at a practice (fictional demo register; ids match the dashboard). */
@Entity
@Table(name = "doctor", indexes = {@Index(columnList = "practiceId"), @Index(columnList = "specialty")})
public class DoctorEntity extends PanacheEntityBase {

    @Id
    public Long id;

    @Column(nullable = false, unique = true, length = 40)
    public String register;

    @Column(nullable = false, length = 80)
    public String firstName;

    @Column(nullable = false, length = 80)
    public String lastName;

    @Column(nullable = false, length = 60)
    public String specialty;

    @Column(nullable = false)
    public Long practiceId;
}
