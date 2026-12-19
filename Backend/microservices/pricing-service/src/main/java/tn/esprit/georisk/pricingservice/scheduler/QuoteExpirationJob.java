package tn.esprit.georisk.pricingservice.scheduler;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import tn.esprit.georisk.pricingservice.service.interfaces.IQuoteService;

/** Tâche quotidienne : un devis est valable 30 jours (dossier), ensuite il passe à EXPIRED. */
@Slf4j
@Component
@RequiredArgsConstructor
public class QuoteExpirationJob {

    private final IQuoteService quoteService;

    @Scheduled(cron = "${pricing.expiration-cron}")
    public void expireOutdatedQuotes() {
        int n = quoteService.expireOutdated();
        log.info("Expiration des devis : {} devis passé(s) à EXPIRED", n);
    }
}