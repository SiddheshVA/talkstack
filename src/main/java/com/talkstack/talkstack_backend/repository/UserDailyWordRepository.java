package com.talkstack.talkstack_backend.repository;

import com.talkstack.talkstack_backend.entity.UserDailyWord;
import com.talkstack.talkstack_backend.entity.enums.DailyWordStatus;
import jakarta.persistence.LockModeType;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

public interface UserDailyWordRepository extends JpaRepository<UserDailyWord, Long> {

    @EntityGraph(attributePaths = "word")
    List<UserDailyWord> findByUserIdAndAssignedDateOrderByIdAsc(Long userId, LocalDate assignedDate);

    @EntityGraph(attributePaths = "word")
    Optional<UserDailyWord> findByIdAndUserId(Long id, Long userId);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select d from UserDailyWord d join fetch d.word where d.id = :id and d.user.id = :userId")
    Optional<UserDailyWord> findByIdAndUserIdForUpdate(@Param("id") Long id, @Param("userId") Long userId);

    @EntityGraph(attributePaths = "word")
    Page<UserDailyWord> findByUserId(Long userId, Pageable pageable);

    @EntityGraph(attributePaths = "word")
    List<UserDailyWord> findAllByUserId(Long userId);

    @Modifying
    @Query("update UserDailyWord d set d.timesUsedLater = d.timesUsedLater + 1 where d.id in :ids")
    int incrementTimesUsedLater(@Param("ids") List<Long> ids);

    @EntityGraph(attributePaths = "word")
    Page<UserDailyWord> findByUserIdAndStatus(Long userId, DailyWordStatus status, Pageable pageable);

    // Every word the user has been given, newest first
    @Query("select w.word from UserDailyWord d join d.word w where d.user.id = :userId order by d.id desc")
    List<String> findWordTextsByUserId(@Param("userId") Long userId);
}
