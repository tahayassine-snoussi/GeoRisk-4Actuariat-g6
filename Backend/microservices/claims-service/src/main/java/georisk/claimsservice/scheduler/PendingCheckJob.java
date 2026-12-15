package georisk.claimsservice.scheduler;

import georisk.claimsservice.service.interfaces.IClaimService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

/**
 * Revérifie toutes les 5 minutes (par défaut) la garantie des sinistres en PENDING_CHECK.
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class PendingCheckJob {

    private final IClaimService claimService;

    @Scheduled(initialDelayString = "${claims.pending-check.initial-delay:60000}",
            fixedDelayString = "${claims.pending-check.delay:300000}")
    public void recheckCoverage() {
        int updated = claimService.recheckPendingClaims();
        if (updated > 0) {
            log.info("PendingCheckJob : {} sinistre(s) PENDING_CHECK mis à jour", updated);
        }
    }
}