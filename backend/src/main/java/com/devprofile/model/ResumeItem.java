package com.devprofile.model;

import jakarta.persistence.*;
import java.time.LocalDate;

// One line of a resume (a job, a degree, a certificate or a skill). Many per user.
@Entity
public class ResumeItem {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(optional = false, fetch = FetchType.LAZY)
    @JoinColumn(name = "user_id", nullable = false)
    private AppUser user;

    @Enumerated(EnumType.STRING) // store "EXPERIENCE", not 0, so reordering the enum is safe
    @Column(nullable = false)
    private ResumeItemType type;

    private String title;
    private String organization;
    private String location;
    private LocalDate startDate;
    private LocalDate endDate; // null = "present"

    @Column(columnDefinition = "text")
    private String description;

    private String grade; // optional, e.g. "86%" or "CGPA 8.2"; used for education

    private int sortOrder;

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }
    public AppUser getUser() { return user; }
    public void setUser(AppUser user) { this.user = user; }
    public ResumeItemType getType() { return type; }
    public void setType(ResumeItemType type) { this.type = type; }
    public String getTitle() { return title; }
    public void setTitle(String title) { this.title = title; }
    public String getOrganization() { return organization; }
    public void setOrganization(String organization) { this.organization = organization; }
    public String getLocation() { return location; }
    public void setLocation(String location) { this.location = location; }
    public LocalDate getStartDate() { return startDate; }
    public void setStartDate(LocalDate startDate) { this.startDate = startDate; }
    public LocalDate getEndDate() { return endDate; }
    public void setEndDate(LocalDate endDate) { this.endDate = endDate; }
    public String getDescription() { return description; }
    public void setDescription(String description) { this.description = description; }
    public String getGrade() { return grade; }
    public void setGrade(String grade) { this.grade = grade; }
    public int getSortOrder() { return sortOrder; }
    public void setSortOrder(int sortOrder) { this.sortOrder = sortOrder; }
}
