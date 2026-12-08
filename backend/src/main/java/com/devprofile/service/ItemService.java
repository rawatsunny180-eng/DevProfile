package com.devprofile.service;

import com.devprofile.dto.ItemDto;
import com.devprofile.dto.ItemRequest;
import com.devprofile.model.ResumeItem;
import com.devprofile.model.ResumeItemType;
import com.devprofile.repo.AppUserRepository;
import com.devprofile.repo.ResumeItemRepository;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

// Every method takes the signed-in user's id and only touches that user's items.
@Service
public class ItemService {

    private final ResumeItemRepository items;
    private final AppUserRepository users;

    public ItemService(ResumeItemRepository items, AppUserRepository users) {
        this.items = items;
        this.users = users;
    }

    @Transactional(readOnly = true)
    public List<ItemDto> list(Long userId, ResumeItemType type) {
        List<ResumeItem> found = (type == null)
                ? items.findByUserIdOrderBySortOrderAsc(userId)
                : items.findByUserIdAndTypeOrderBySortOrderAsc(userId, type);
        return found.stream().map(ItemDto::from).toList();
    }

    @Transactional
    public ItemDto create(Long userId, ItemRequest req) {
        ResumeItem item = new ResumeItem();
        item.setUser(users.findById(userId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "User no longer exists")));
        copy(req, item);
        return ItemDto.from(items.save(item));
    }

    @Transactional
    public ItemDto update(Long userId, Long id, ItemRequest req) {
        ResumeItem item = findOwn(userId, id);
        copy(req, item);
        return ItemDto.from(item);
    }

    @Transactional
    public void delete(Long userId, Long id) {
        items.delete(findOwn(userId, id));
    }

    // Another user's item gives 404 (not 403), so we don't even reveal that it exists.
    private ResumeItem findOwn(Long userId, Long id) {
        return items.findByIdAndUserId(id, userId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Item not found"));
    }

    private void copy(ItemRequest req, ResumeItem item) {
        item.setType(req.type());
        item.setTitle(req.title());
        item.setOrganization(req.organization());
        item.setLocation(req.location());
        item.setStartDate(req.startDate());
        item.setEndDate(req.endDate());
        item.setDescription(req.description());
        item.setGrade(req.grade());
        item.setSortOrder(req.sortOrder() == null ? 0 : req.sortOrder());
    }
}
