package georisk.propertyservice.service.interfaces;

import georisk.propertyservice.client.DevisDto;
import georisk.propertyservice.domain.entities.Propriete;

public interface ITarificationService {
    /** S2 : demande le devis de cette propriété à MS3. Lève une exception si MS3 échoue. */
    DevisDto demanderDevis(Propriete propriete);
}