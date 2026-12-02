package com.bitlag.portal;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.context.properties.ConfigurationPropertiesScan;

/**
 * Application entry point.
 *
 * <p>{@code @ConfigurationPropertiesScan} is required: {@code LegacyPortalProperties} and
 * {@code WebCorsProperties} are {@code @ConfigurationProperties} records without a
 * {@code @Component}/{@code @Configuration} stereotype, so without the scan no bean is registered
 * for them and the context fails while wiring their consumers.</p>
 */
@SpringBootApplication
@ConfigurationPropertiesScan
public class PortalApplication {

	public static void main(String[] args) {
		SpringApplication.run(PortalApplication.class, args);
	}

}
