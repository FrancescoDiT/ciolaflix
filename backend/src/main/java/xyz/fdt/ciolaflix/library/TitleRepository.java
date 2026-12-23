package xyz.fdt.ciolaflix.library;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.transaction.annotation.Transactional;

interface TitleRepository extends JpaRepository<Title, Title.Id> {

    @Transactional
    @Modifying
    @Query("insert into Title (id) values (:id) on conflict do nothing")
    void addIfAbsent(Title.Id id);
}
