package sn.campusguide.campus.admin;

import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;

import java.lang.annotation.ElementType;
import java.lang.annotation.Retention;
import java.lang.annotation.RetentionPolicy;
import java.lang.annotation.Target;

/**
 * Composant de l'outil d'administration : absent quand {@code campus.admin.actif=false} (profil 5g).
 * Les adresses /api/admin/** répondent alors 404, comme si l'outil n'existait pas.
 */
@Retention(RetentionPolicy.RUNTIME)
@Target({ElementType.TYPE, ElementType.METHOD})
@ConditionalOnProperty(prefix = "campus.admin", name = "actif", havingValue = "true", matchIfMissing = true)
public @interface AdminActif {}
