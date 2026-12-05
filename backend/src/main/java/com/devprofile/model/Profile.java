package com.devprofile.model;

import jakarta.persistence.*;

// Exactly one profile per user.
@Entity
public class Profile {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    // Creates a user_id foreign key column; unique = true enforces "one per user".
    @OneToOne(optional = false, fetch = FetchType.LAZY)
    @JoinColumn(name = "user_id", nullable = false, unique = true)
    private AppUser user;

    private String headline;

    @Column(columnDefinition = "text") // long text, no 255-char limit
    private String summary;

    private String phone;
    private String location;
    private String githubUsername;
    private String leetcodeUsername;
    private String codeforcesHandle;

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }
    public AppUser getUser() { return user; }
    public void setUser(AppUser user) { this.user = user; }
    public String getHeadline() { return headline; }
    public void setHeadline(String headline) { this.headline = headline; }
    public String getSummary() { return summary; }
    public void setSummary(String summary) { this.summary = summary; }
    public String getPhone() { return phone; }
    public void setPhone(String phone) { this.phone = phone; }
    public String getLocation() { return location; }
    public void setLocation(String location) { this.location = location; }
    public String getGithubUsername() { return githubUsername; }
    public void setGithubUsername(String githubUsername) { this.githubUsername = githubUsername; }
    public String getLeetcodeUsername() { return leetcodeUsername; }
    public void setLeetcodeUsername(String leetcodeUsername) { this.leetcodeUsername = leetcodeUsername; }
    public String getCodeforcesHandle() { return codeforcesHandle; }
    public void setCodeforcesHandle(String codeforcesHandle) { this.codeforcesHandle = codeforcesHandle; }
}
