-- Hibernate Panache uses pooled sequences with an allocation size of 50.
CREATE SEQUENCE device_token_seq START WITH 1 INCREMENT BY 50;
CREATE SEQUENCE disruption_seq START WITH 1 INCREMENT BY 50;
CREATE SEQUENCE kvb_message_seq START WITH 1 INCREMENT BY 50;
CREATE SEQUENCE kvb_note_seq START WITH 1 INCREMENT BY 50;
CREATE SEQUENCE message_answer_seq START WITH 1 INCREMENT BY 50;
CREATE SEQUENCE myentity_seq START WITH 1 INCREMENT BY 50;
CREATE SEQUENCE offline_period_seq START WITH 1 INCREMENT BY 50;
CREATE SEQUENCE practice_account_seq START WITH 1 INCREMENT BY 50;
CREATE SEQUENCE practice_status_seq START WITH 1 INCREMENT BY 50;

CREATE TABLE dashboard_metadata (
    id bigint PRIMARY KEY,
    data text NOT NULL
);
CREATE TABLE dashboard_state (
    id bigint PRIMARY KEY,
    data text NOT NULL,
    initial_data text NOT NULL
);
CREATE TABLE dashboard_office (
    id bigint PRIMARY KEY,
    cell integer NOT NULL,
    name varchar(255),
    last_status varchar(255),
    age integer NOT NULL,
    longitude double precision NOT NULL,
    latitude double precision NOT NULL,
    specialty integer NOT NULL,
    city_index integer NOT NULL,
    initial_last varchar(255),
    initial_age integer NOT NULL
);
CREATE TABLE dashboard_doctor (
    id bigint PRIMARY KEY,
    first_name varchar(255),
    last_name varchar(255),
    email varchar(255),
    specialty integer NOT NULL,
    office_id bigint NOT NULL,
    register_id varchar(255)
);
CREATE TABLE practice_account (
    id bigint PRIMARY KEY,
    username varchar(40) NOT NULL UNIQUE,
    practicename varchar(200) NOT NULL,
    passwordhash varchar(200) NOT NULL,
    blocked boolean NOT NULL,
    createdat timestamp(6) with time zone NOT NULL,
    lastseenat timestamp(6) with time zone
);
CREATE TABLE device_token (
    id bigint PRIMARY KEY,
    tokenhash varchar(64) NOT NULL UNIQUE,
    accountid bigint NOT NULL,
    devicename varchar(80),
    createdat timestamp(6) with time zone NOT NULL,
    lastseenat timestamp(6) with time zone,
    revokedat timestamp(6) with time zone
);
CREATE TABLE disruption (
    id bigint PRIMARY KEY,
    practicename varchar(200) NOT NULL,
    kind varchar(20) NOT NULL,
    note varchar(200),
    clientid varchar(80),
    reportedat timestamp(6) with time zone NOT NULL,
    resolvedat timestamp(6) with time zone,
    resolvedby varchar(10),
    UNIQUE (practicename, clientid)
);
CREATE TABLE kvb_message (
    id bigint PRIMARY KEY,
    type varchar(10) NOT NULL,
    title varchar(120) NOT NULL,
    body varchar(2000),
    audienceall boolean NOT NULL,
    targetlat double precision,
    targetlon double precision,
    targetradiuskm double precision,
    targetlabel varchar(120),
    sentat timestamp(6) with time zone NOT NULL
);
CREATE TABLE kvb_message_option (
    message_id bigint NOT NULL REFERENCES kvb_message (id),
    option_text varchar(60)
);
CREATE TABLE kvb_message_recipient (
    message_id bigint NOT NULL REFERENCES kvb_message (id),
    practice_name varchar(200) NOT NULL,
    PRIMARY KEY (message_id, practice_name)
);
CREATE TABLE message_answer (
    id bigint PRIMARY KEY,
    messageid bigint NOT NULL,
    practicename varchar(200) NOT NULL,
    answer varchar(60) NOT NULL,
    answeredat timestamp(6) with time zone NOT NULL,
    UNIQUE (messageid, practicename)
);
CREATE TABLE kvb_note (
    id bigint PRIMARY KEY,
    practicename varchar(200) NOT NULL,
    text varchar(1000) NOT NULL,
    sentat timestamp(6) with time zone NOT NULL,
    readbykvb boolean NOT NULL
);
CREATE TABLE offline_period (
    id bigint PRIMARY KEY,
    accountid bigint NOT NULL,
    fromat timestamp(6) with time zone NOT NULL,
    toat timestamp(6) with time zone NOT NULL
);
CREATE INDEX offline_period_accountid_idx ON offline_period (accountid);
CREATE TABLE practice_status (
    id bigint PRIMARY KEY,
    practicename varchar(255) NOT NULL,
    status varchar(255) NOT NULL,
    message varchar(255),
    updatedat timestamp(6) with time zone NOT NULL
);
CREATE TABLE myentity (
    id bigint PRIMARY KEY,
    field varchar(255)
);
