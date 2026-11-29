package de.kvb.insthealthcom.model;

import jakarta.persistence.Id;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.SequenceGenerator;
import jakarta.persistence.Entity;


/** Retained to validate the existing schema. */
@Entity
public class MyEntity {
    @Id
    @GeneratedValue(strategy = GenerationType.SEQUENCE, generator = "myentity_generator")
    @SequenceGenerator(name = "myentity_generator", sequenceName = "myentity_seq", allocationSize = 50)
    public Long id;

    public String field;
}
