package xyz.fdt.ciolaflix.shared;

import java.lang.annotation.ElementType;
import java.lang.annotation.Retention;
import java.lang.annotation.RetentionPolicy;
import java.lang.annotation.Target;
import org.springframework.dao.PessimisticLockingFailureException;
import org.springframework.resilience.annotation.Retryable;

/**
 * InnoDB may pick a legitimate write as the victim of a deadlock and undo its whole transaction, which is then repeated.
 * Only for methods that start the transaction: inside an existing one there would be nothing left to repeat.
 */
@Target({ElementType.TYPE, ElementType.METHOD})
@Retention(RetentionPolicy.RUNTIME)
@Retryable(includes = PessimisticLockingFailureException.class, maxRetries = 4, delay = 20, jitter = 20)
public @interface RetryOnDeadlock {
}
