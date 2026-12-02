package com.bitlag.portal.integration.legacy.parser;

import org.springframework.context.ApplicationContext;
import org.springframework.stereotype.Component;

import java.util.List;
import java.util.Map;

/***
 * Registry for module parsers. Collects all ModuleParser beans and provides lookup by path.
 */
@Component
public class ParserRegistry {

    private final Map<String, ModuleParser<?>> parsersByPath;

    @SuppressWarnings("unchecked")
    public ParserRegistry(ApplicationContext applicationContext) {
        Map<String, ModuleParser> beans = applicationContext.getBeansOfType(ModuleParser.class);
        this.parsersByPath = (Map<String, ModuleParser<?>>) (Map<?, ?>) beans;
    }

    /**
     * Get parser for a specific legacy path.
     */
    @SuppressWarnings("unchecked")
    public <T> ModuleParser<T> getParser(String path) {
        return (ModuleParser<T>) parsersByPath.get(path);
    }

    /**
     * Get all enabled parsers.
     */
    public List<ModuleParser<?>> getEnabledParsers() {
        return parsersByPath.values().stream()
                .filter(ModuleParser::isEnabled)
                .toList();
    }

    /**
     * Get all parsers (including disabled).
     */
    public List<ModuleParser<?>> getAllParsers() {
        return List.copyOf(parsersByPath.values());
    }
}
